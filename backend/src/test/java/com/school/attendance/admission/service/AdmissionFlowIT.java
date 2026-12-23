package com.school.attendance.admission.service;

import com.school.attendance.admission.dto.AdmissionRequests;
import com.school.attendance.admission.dto.AdmissionResponses;
import com.school.attendance.admission.entity.*;
import com.school.attendance.admission.repository.AdmissionMessageRepository;
import com.school.attendance.admission.repository.AdmissionQuestionRepository;
import com.school.attendance.admission.repository.CandidateSittingRepository;
import com.school.attendance.codeset.service.CodeSetLookupService;
import com.school.attendance.common.exception.BusinessException;
import com.school.attendance.email.service.EmailService;
import com.school.attendance.school.entity.School;
import com.school.attendance.school.enums.EducationalTier;
import com.school.attendance.school.repository.SchoolRepository;
import com.school.attendance.student.service.Actor;
import com.school.attendance.user.entity.SchoolSection;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.jdbc.AutoConfigureTestDatabase;
import org.springframework.boot.test.autoconfigure.orm.jpa.DataJpaTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.testcontainers.containers.PostgreSQLContainer;

import java.time.LocalDate;
import java.time.LocalTime;
import java.util.*;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;

/**
 * Whole admission journey against a real Postgres (Testcontainers): register → documents →
 * entrance test (CBT, exam portal) → final results → offer → payment → ready to enrol.
 */
@DataJpaTest
@ActiveProfiles("test")
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@Import({com.school.attendance.school.service.SchoolTiers.class, com.school.attendance.academiccalendar.service.CalendarScope.class, AdmissionPipelineService.class, AdmissionIntakeService.class, QuestionBankService.class, AdmissionApplicationService.class,
        EntranceTestService.class, ExamPortalService.class, OfferPortalService.class, AdmissionJournal.class, AdmissionViews.class,
        AdmissionSeats.class, AdmissionAudit.class, com.school.attendance.audit.service.AuditLogService.class,
        com.school.attendance.audit.mapper.AuditLogMapper.class, com.school.attendance.user.service.UserContactRules.class})
class AdmissionFlowIT {

    static final PostgreSQLContainer<?> POSTGRES = new PostgreSQLContainer<>("postgres:16-alpine");

    static {
        POSTGRES.start();
    }

    @DynamicPropertySource
    static void datasource(DynamicPropertyRegistry r) {
        r.add("spring.datasource.url", POSTGRES::getJdbcUrl);
        r.add("spring.datasource.username", POSTGRES::getUsername);
        r.add("spring.datasource.password", POSTGRES::getPassword);
        r.add("spring.jpa.hibernate.ddl-auto", () -> "create-drop");
        r.add("spring.flyway.enabled", () -> "false");
    }

    @MockBean EmailService emailService;
    @MockBean SchoolRepository schoolRepository;
    @MockBean CodeSetLookupService codeSets;
    @MockBean com.school.attendance.security.TenantContext ctx;
    @Autowired com.school.attendance.academiccalendar.repository.AcademicSessionRepository sessionRepo;
    @Autowired com.school.attendance.academiccalendar.repository.AcademicTermRepository termRepo;

    @Autowired AdmissionPipelineService pipelines;
    @Autowired AdmissionIntakeService intakes;
    @Autowired QuestionBankService bank;
    @Autowired AdmissionApplicationService applications;
    @Autowired EntranceTestService tests;
    @Autowired ExamPortalService exam;
    @Autowired AdmissionViews views;
    @Autowired CandidateSittingRepository sittings;
    @Autowired AdmissionMessageRepository messages;
    @Autowired AdmissionQuestionRepository questionRepo;
    @Autowired OfferPortalService offers;
    @Autowired com.school.attendance.admission.repository.AdmissionApplicationRepository applicationRepo;
    @Autowired com.school.attendance.audit.repository.AuditLogRepository auditLogs;
    @Autowired AdmissionSeats seatsService;
    @Autowired com.school.attendance.user.repository.UserRepository users;

    final UUID tenantId = UUID.randomUUID();
    final UUID schoolId = UUID.randomUUID();
    final Actor admin = new Actor(UUID.randomUUID(), "Mr. Admin", true);
    final Actor registrar = new Actor(UUID.randomUUID(), "Mrs. Registrar", false);
    /** The session applicants join: upcoming, its First Term ending well after intakes close. */
    com.school.attendance.academiccalendar.entity.AcademicSession nextSession;
    com.school.attendance.academiccalendar.entity.AcademicTerm firstTerm;

    @BeforeEach
    void school() {
        School school = School.builder().name("Covenant Junior Secondary").tenantId(tenantId)
                .educationalTiers(new HashSet<>(Set.of(EducationalTier.JUNIOR_SECONDARY, EducationalTier.PRIMARY))).build();
        when(schoolRepository.findById(any())).thenReturn(Optional.of(school));
        when(ctx.getCurrentTenantId()).thenReturn(Optional.of(tenantId));
        nextSession = calendarSession("2027/2028", LocalDate.now().minusDays(10), com.school.attendance.academiccalendar.entity.SessionStatus.UPCOMING);
        firstTerm = termRepo.findBySessionIdOrderBySequenceAsc(nextSession.getId()).get(0);
    }

    /** A session of the tenant calendar with three terms of about three months. */
    com.school.attendance.academiccalendar.entity.AcademicSession calendarSession(String name, LocalDate start,
                                                                                  com.school.attendance.academiccalendar.entity.SessionStatus status) {
        var s = sessionRepo.save(com.school.attendance.academiccalendar.entity.AcademicSession.builder().tenantId(tenantId).name(name)
                .label(name).startDate(start).endDate(start.plusDays(320)).status(status).inheritStatutoryHolidays(false).revision(1L).build());
        for (int i = 0; i < 3; i++) {
            termRepo.save(com.school.attendance.academiccalendar.entity.AcademicTerm.builder().sessionId(s.getId()).tenantId(tenantId)
                    .sequence(i + 1).name(new String[]{"First Term", "Second Term", "Third Term"}[i])
                    .startDate(start.plusDays(i * 110L)).endDate(start.plusDays(i * 110L + 95)).build());
        }
        return s;
    }

    @Test
    void fullJourneyFromApplicationToEnrolment() {
        // ---- Tenant: question bank
        AdmissionQuestion q1 = question("ENG", "Pick the noun", AdmissionQuestion.Type.SINGLE, "b", 2);
        AdmissionQuestion q2 = question("ENG", "The sun rises in the east", AdmissionQuestion.Type.TRUE_FALSE, "a", 2);
        question("MTH", "2 + 2", AdmissionQuestion.Type.SINGLE, "c", 1);
        question("MTH", "3 x 3", AdmissionQuestion.Type.SINGLE, "a", 1);
        // A school submission is not usable until approved
        AdmissionQuestion pending = bank.create(tenantId, schoolId, saveQ("MTH", "10 / 2", AdmissionQuestion.Type.SINGLE, "a", 1), registrar);
        assertThat(pending.getStatus()).isEqualTo(AdmissionQuestion.Status.PENDING);
        assertThat(bank.listForSchool(tenantId, schoolId)).hasSize(5);
        assertThat(bank.listForSchool(tenantId, UUID.randomUUID())).hasSize(4);
        // A JSS 2 question must never reach a JSS 1 paper
        AdmissionQuestion jss2 = bank.create(tenantId, null, saveQ("MTH", "JSS 2 only: 12 x 12", AdmissionQuestion.Type.SINGLE, "b", 1, "JSS2"), admin);
        assertThat(jss2.getLevel()).isEqualTo("JSS 2");
        assertThatThrownBy(() -> bank.create(tenantId, null, saveQ("MTH", "Wrong tier", AdmissionQuestion.Type.SINGLE, "b", 1, "Primary 3"), admin))
                .hasMessageContaining("is not a Junior Secondary class");

        // ---- School: intake and applicant
        AdmissionIntake intake = intakes.create(tenantId, schoolId, new AdmissionRequests.SaveIntake(null, nextSession.getId(), null,
                List.of(SchoolSection.JUNIOR_SECONDARY), LocalDate.now().minusDays(5), LocalDate.now().plusDays(30), AdmissionIntake.Status.OPEN,
                null, null, null), admin);
        AdmissionApplication app = applications.register(tenantId, schoolId, register(intake.getId(), "Chidera"), registrar);
        assertThat(app.getRef()).isEqualTo("ADM-2027-0001");
        assertThat(app.getGuardianPhone()).startsWith("+234");
        assertThat(applications.stageOf(app).type()).isEqualTo(PipelineStage.Type.DOCUMENT_REVIEW);
        assertThatThrownBy(() -> applications.register(tenantId, schoolId, register(intake.getId(), "Chidera"), registrar))
                .hasMessageContaining("already applied");

        assertThatThrownBy(() -> applications.advance(app.getId(), schoolId, registrar)).hasMessage("Tick all required documents first.");
        applications.setDocuments(app.getId(), schoolId, new AdmissionRequests.Documents(true, true, true), registrar);
        applications.advance(app.getId(), schoolId, registrar);
        assertThat(applications.stageOf(applications.get(app.getId(), schoolId)).type()).isEqualTo(PipelineStage.Type.ENTRANCE_TEST);

        // A second applicant who will not turn up
        AdmissionApplication absent = applications.register(tenantId, schoolId, register(intake.getId(), "Tobi"), registrar);
        applications.setDocuments(absent.getId(), schoolId, new AdmissionRequests.Documents(true, true, true), registrar);
        applications.advance(absent.getId(), schoolId, registrar);

        // ---- Paper: ENG fixed (q1 + q2 = 4 marks), MTH random 2 x 3 marks = 6
        EntranceTestPaper paper = tests.create(tenantId, schoolId, new AdmissionRequests.SavePaper(intake.getId(), null,
                SchoolSection.JUNIOR_SECONDARY, "JSS 1", EntranceTestPaper.Mode.CBT, EntranceTestPaper.Venue.SCHOOL,
                LocalDate.now(), LocalTime.of(9, 0), 60, "Answer every question.", 50, true, List.of(
                new TestSection("sec-eng", "ENG", TestSection.Selection.FIXED, List.of(q1.getId(), q2.getId()), 0, 0, 0),
                new TestSection("sec-mth", "MTH", TestSection.Selection.RANDOM, List.of(), 2, 3, 0))));
        assertThat(tests.problems(paper)).isEmpty();
        assertThat(tests.maxMarks(paper)).isEqualTo(10);
        // The name comes from the class and intake (its session and joining term)
        assertThat(paper.getName()).isEqualTo("JSS 1 Entrance Test – 2027/2028 First Term");
        EntranceTestPaper other = tests.create(tenantId, schoolId, new AdmissionRequests.SavePaper(intake.getId(), "Wrong picks",
                SchoolSection.JUNIOR_SECONDARY, "jss1", EntranceTestPaper.Mode.CBT, EntranceTestPaper.Venue.SCHOOL,
                LocalDate.now(), LocalTime.of(9, 0), 60, null, 50, true, List.of(
                new TestSection("sec-m", "MTH", TestSection.Selection.FIXED, List.of(jss2.getId()), 0, 0, 0),
                new TestSection("sec-e", "ENG", TestSection.Selection.RANDOM, List.of(), 3, 1, 0))));
        assertThat(other.getLevel()).isEqualTo("JSS 1");
        assertThat(other.getName()).isEqualTo("JSS 1 Entrance Test – 2027/2028 First Term – Wrong picks");
        assertPaperRules(intake);
        assertThat(tests.problems(other)).containsExactly(
                "MTH: a picked question is not set for JSS 1. Pick JSS 1 questions only.",
                "ENG: the bank has 2 approved JSS 1 questions, fewer than the 3 to draw.");
        tests.setStatus(paper.getId(), schoolId, EntranceTestPaper.Status.PUBLISHED, admin);
        assertThat(tests.eligible(paper.getId(), schoolId)).hasSize(2);
        tests.schedule(paper.getId(), schoolId, List.of(app.getId(), absent.getId()), registrar);
        assertThat(tests.eligible(paper.getId(), schoolId)).isEmpty();

        CandidateSitting seat = sittings.findByApplicationId(app.getId()).orElseThrow();
        assertThat(seat.getQuestions().get("sec-mth")).hasSize(2).doesNotContain(jss2.getId());
        assertThat(seat.getCandidateNo()).isEqualTo("JSS1-0001");
        assertThat(seat.getQuestions().get("sec-mth")).hasSize(2);

        // ---- Exam portal
        AdmissionRequests.ExamLogin login = new AdmissionRequests.ExamLogin("jss1-0001", seat.getAccessCode().toLowerCase(), tests.get(paper.getId(), schoolId).getInvigilatorPin());
        assertThatThrownBy(() -> exam.login(login)).hasMessageContaining("has not started yet");
        tests.setStatus(paper.getId(), schoolId, EntranceTestPaper.Status.IN_PROGRESS, admin);
        assertThatThrownBy(() -> exam.login(new AdmissionRequests.ExamLogin("JSS1-0001", seat.getAccessCode(), "0000")))
                .hasMessage("The centre PIN is not correct.");
        assertThat(sittings.findById(seat.getId()).orElseThrow().getFailedLogins()).isEqualTo(1); // counted despite the refusal
        assertThatThrownBy(() -> exam.login(new AdmissionRequests.ExamLogin("JSS1-0002", seat.getAccessCode(), "")))
                .hasMessage("Candidate number or access code is not correct.");

        String token = exam.login(login);
        AdmissionResponses.ExamSession before = exam.session(token);
        assertThat(before.sections()).isEmpty(); // no questions before the clock starts
        AdmissionResponses.ExamSession started = exam.start(token);
        assertThat(started.deadlineAt()).isAfter(started.startedAt());
        assertThat(started.sections()).hasSize(2);
        // The candidate's view carries no correct answers
        assertThat(AdmissionResponses.ExamQuestion.class.getRecordComponents())
                .extracting(java.lang.reflect.RecordComponent::getName).doesNotContain("correct");

        // Answer every question correctly
        Map<UUID, AdmissionQuestion> byId = new HashMap<>();
        bank.listForTenant(tenantId).forEach(q -> byId.put(q.getId(), q));
        for (AdmissionResponses.ExamSection sec : started.sections()) {
            for (AdmissionResponses.ExamQuestion eq : sec.questions()) {
                exam.answer(token, new AdmissionRequests.ExamAnswer(eq.id(), byId.get(eq.id()).getCorrect()));
            }
        }
        assertThatThrownBy(() -> exam.answer(token, new AdmissionRequests.ExamAnswer(pending.getId(), List.of("a"))))
                .hasMessage("This question is not on your paper.");
        assertThatThrownBy(() -> exam.answer(token, new AdmissionRequests.ExamAnswer(q1.getId(), List.of("zzz"))))
                .hasMessage("Pick one of the options shown.");
        exam.tabSwitch(token);
        exam.submit(token);
        assertThatThrownBy(() -> exam.login(login)).hasMessage("You have already submitted this test.");

        // ---- Close: the no-show becomes absent; then publish (final)
        tests.setStatus(paper.getId(), schoolId, EntranceTestPaper.Status.CLOSED, admin);
        assertThat(sittings.findByApplicationId(absent.getId()).orElseThrow().getStatus()).isEqualTo(CandidateSitting.Status.ABSENT);
        assertThatThrownBy(() -> tests.publishResults(paper.getId(), schoolId, "PUBLISH", registrar))
                .hasMessage("Only the School Admin can publish results.");
        assertThatThrownBy(() -> tests.publishResults(paper.getId(), schoolId, "yes", admin)).isInstanceOf(BusinessException.class);
        tests.publishResults(paper.getId(), schoolId, "PUBLISH", admin);

        AdmissionApplication passed = applications.get(app.getId(), schoolId);
        assertThat(passed.getResult().total()).isEqualTo(10);
        assertThat(passed.getResult().max()).isEqualTo(10);
        assertThat(passed.getResult().passed()).isTrue();
        assertThat(passed.getResult().bySubject()).extracting(TestResult.SubjectScore::subject).containsExactly("ENG", "MTH");
        assertThat(applications.stageOf(passed).type()).isEqualTo(PipelineStage.Type.OFFER);
        assertThat(applications.get(absent.getId(), schoolId).getStatus()).isEqualTo(AdmissionApplication.Status.NOT_ADMITTED);
        assertThatThrownBy(() -> tests.publishResults(paper.getId(), schoolId, "PUBLISH", admin)).hasMessage("Results are already published.");

        // ---- Offer → payment → placement
        assertThatThrownBy(() -> applications.advance(app.getId(), schoolId, registrar)).hasMessage("Issue the admission offer first.");
        applications.issueOffer(app.getId(), schoolId, null, registrar);
        AdmissionApplication offered = applications.get(app.getId(), schoolId);
        assertThat(offered.getStatus()).isEqualTo(AdmissionApplication.Status.OFFERED);
        assertThat(offered.getOfferRespondBy()).isEqualTo(java.time.LocalDate.now().plusDays(14));
        assertThat(offered.getOfferTokenHash()).hasSize(64);
        // The private link is only in the email, never in the copy staff can read
        assertThat(messages.findByApplicationIdOrderByCreatedAtAsc(app.getId())).allSatisfy(m -> assertThat(m.getBody()).doesNotContain("admission-offer"));
        assertThatThrownBy(() -> applications.advance(app.getId(), schoolId, registrar)).hasMessage("Waiting for the guardian to accept the offer.");
        assertThatThrownBy(() -> applications.recordOfferAnswer(app.getId(), schoolId, true, "  ", registrar))
                .hasMessage("Say how the guardian gave their answer.");

        // ---- The guardian answers through the link (the real token is only in the email; use a known one)
        offered.setOfferTokenHash(ExamPortalService.sha256("guardian-link"));
        applicationRepo.saveAndFlush(offered);
        assertThatThrownBy(() -> offers.view("not-a-link")).hasMessage(OfferPortalService.NOT_FOUND);
        AdmissionResponses.OfferView open = offers.view("guardian-link");
        assertThat(open.state()).isEqualTo("OPEN");
        assertThat(open.childFirstName()).isEqualTo("Chidera");
        assertThatThrownBy(() -> offers.respond("guardian-link", new AdmissionRequests.OfferResponse(java.time.LocalDate.of(2000, 1, 1), true, null)))
                .hasMessage("That date of birth does not match our records. 4 tries left.");
        assertThat(applications.get(app.getId(), schoolId).failedOfferChecks()).isEqualTo(1);
        AdmissionResponses.OfferView accepted = offers.respond("guardian-link", new AdmissionRequests.OfferResponse(offered.getDateOfBirth(), true, null));
        assertThat(accepted.state()).isEqualTo("ACCEPTED");
        AdmissionApplication answered = applications.get(app.getId(), schoolId);
        assertThat(answered.getStatus()).isEqualTo(AdmissionApplication.Status.ACCEPTED);
        assertThat(answered.getOfferAnsweredVia()).isEqualTo(AdmissionApplication.OfferChannel.GUARDIAN_LINK);
        assertThat(answered.getOfferAnsweredAt()).isNotNull();
        assertThatThrownBy(() -> offers.respond("guardian-link", new AdmissionRequests.OfferResponse(offered.getDateOfBirth(), false, null)))
                .hasMessage("This offer has already been accepted.");
        assertThat(views.detail(answered, false).application().offer().answeredVia()).isEqualTo(AdmissionApplication.OfferChannel.GUARDIAN_LINK);
        applications.advance(app.getId(), schoolId, registrar);
        assertThatThrownBy(() -> applications.advance(app.getId(), schoolId, registrar)).hasMessage("Mark the payment as received first.");
        applications.setPayment(app.getId(), schoolId, new AdmissionRequests.Payment(true, "Receipt 0042"), registrar);
        applications.advance(app.getId(), schoolId, registrar);
        AdmissionApplication placed = applications.get(app.getId(), schoolId);
        assertThat(applications.stageOf(placed).type()).isEqualTo(PipelineStage.Type.PLACEMENT);

        assertThatThrownBy(() -> applications.requireReadyForEnrolment(app.getId(), schoolId, SchoolSection.JUNIOR_SECONDARY, nextSession.getId(), registrar))
                .hasMessage("Only the School Admin can confirm enrolment.");
        assertThatThrownBy(() -> applications.requireReadyForEnrolment(app.getId(), schoolId, SchoolSection.PRIMARY, nextSession.getId(), admin))
                .hasMessageContaining("applied for");
        // Admitted for 2027/2028: placing the learner in another session is refused
        assertThatThrownBy(() -> applications.requireReadyForEnrolment(app.getId(), schoolId, SchoolSection.JUNIOR_SECONDARY, UUID.randomUUID(), admin))
                .hasMessageContaining("was admitted for the 2027/2028 session");
        AdmissionApplication ready = applications.requireReadyForEnrolment(app.getId(), schoolId, SchoolSection.JUNIOR_SECONDARY, nextSession.getId(), admin);
        applications.markEnrolled(ready, UUID.randomUUID(), "COV/2027/0001", admin);
        assertThat(applications.get(app.getId(), schoolId).getStatus()).isEqualTo(AdmissionApplication.Status.ENROLLED);

        // ---- Views and guardian messages
        AdmissionResponses.ApplicationDetail detail = views.detail(applications.get(app.getId(), schoolId), false);
        assertThat(detail.application().sitting().accessCode()).isNull();
        assertThat(detail.events()).extracting(AdmissionResponses.Event::text).contains("Test submitted by the candidate");
        // received, documents complete (test stage), exam slip, result, offer, payment stage
        assertThat(messages.findByApplicationIdOrderByCreatedAtAsc(app.getId())).extracting(AdmissionMessage::getSubject)
                .containsExactly("Document review", "Entrance test", "Entrance test exam slip", "Entrance test result",
                        "Offer of admission", "Offer accepted", "Acceptance fee");
        assertThat(views.candidates(tests.get(paper.getId(), schoolId), applications.list(schoolId), true))
                .hasSize(2).allSatisfy(c -> assertThat(c.sitting().accessCode()).isNotNull());
    }

    @Test
    void publishingAPipelineVersionKeepsOldApplicationsOnTheirVersion() {
        AdmissionPipeline v1 = pipelines.current(tenantId);
        List<PipelineStage> stages = new ArrayList<>(v1.getStages());
        stages.set(2, new PipelineStage("stg-interview", "Interview", PipelineStage.Type.INTERVIEW, true, false, ""));
        AdmissionPipeline v2 = pipelines.publish(tenantId, stages, "Interviews on", admin);
        assertThat(v2.getVersion()).isEqualTo(2);
        assertThat(pipelines.current(tenantId).getId()).isEqualTo(v2.getId());

        List<PipelineStage> broken = new ArrayList<>(stages);
        broken.remove(broken.size() - 1);
        assertThatThrownBy(() -> pipelines.publish(tenantId, broken, null, admin)).hasMessageContaining("Placement & enrolment must stay on.");
    }


    // ---- Seats, waiting list and offers that run out --------------------------------

    @Test
    void seatsWaitingListAndAutoOfferOfFreedSeats() {
        AdmissionIntake intake = intake(Map.of("jss1", 1), true);
        assertThat(intake.getSeats()).containsEntry("JSS 1", 1);
        assertThatThrownBy(() -> intakes.update(intake.getId(), schoolId, intakeRequest(Map.of("Primary 3", 10), true), admin))
                .hasMessage("Primary 3 is not in a tier this intake accepts.");

        AdmissionApplication ada = atOffer(intake, "Ada", 80);
        AdmissionApplication bayo = atOffer(intake, "Bayo", 90);
        AdmissionApplication chi = atOffer(intake, "Chi", null);
        exempt(chi);

        // Ranked by score, best first; exempt (no score) after the scored applicants
        assertThat(seatsService.waitingList(intake.getId(), "JSS 1")).extracting(AdmissionApplication::getFirstName).containsExactly("Bayo", "Ada", "Chi");
        assertThat(seatsService.positions(applicationRepo.findByIntakeId(intake.getId()))).containsEntry(bayo.getId(), 1).containsEntry(chi.getId(), 3);

        applications.issueOffer(bayo.getId(), schoolId, null, registrar);
        assertThatThrownBy(() -> applications.issueOffer(ada.getId(), schoolId, null, registrar))
                .hasMessageContaining("All 1 seats for JSS 1").hasMessageContaining("waiting list");
        AdmissionSeats.ClassSeats jss1 = seat(intake);
        assertThat(jss1.taken()).isEqualTo(1);
        assertThat(jss1.free()).isZero();
        assertThat(jss1.waiting()).isEqualTo(2);

        // Bayo declines: the seat goes to the top of the waiting list (Ada) automatically
        applications.recordOfferAnswer(bayo.getId(), schoolId, false, "Phoned the office: chose another school", registrar);
        assertThat(applications.get(ada.getId(), schoolId).getStatus()).isEqualTo(AdmissionApplication.Status.OFFERED);
        assertThat(applications.get(chi.getId(), schoolId).getStatus()).isEqualTo(AdmissionApplication.Status.IN_PROGRESS);

        // Ada is withdrawn while holding the seat: Chi (exempt) is next
        applications.withdraw(ada.getId(), schoolId, "Family relocated", registrar);
        AdmissionApplication chiOffered = applications.get(chi.getId(), schoolId);
        assertThat(chiOffered.getStatus()).isEqualTo(AdmissionApplication.Status.OFFERED);

        // Chi's guardian never answers: the offer lapses, the seat is free, nobody is left waiting
        chiOffered.setOfferRespondBy(LocalDate.now().minusDays(1));
        applicationRepo.saveAndFlush(chiOffered);
        assertThat(applications.sweepOffer(chi.getId(), LocalDate.now())).isEqualTo(AdmissionApplicationService.OfferSweep.LAPSED);
        assertThat(applications.sweepOffer(chi.getId(), LocalDate.now())).isEqualTo(AdmissionApplicationService.OfferSweep.NONE);
        AdmissionApplication lapsed = applications.get(chi.getId(), schoolId);
        assertThat(lapsed.getOfferLapsedAt()).isNotNull();
        assertThat(seat(intake).free()).isEqualTo(1);
        assertThat(messages.findByApplicationIdOrderByCreatedAtAsc(chi.getId())).extracting(AdmissionMessage::getSubject).contains("Offer of admission lapsed");

        // The school extends the offer with a new link: it holds the seat again
        applications.resendOfferLink(chi.getId(), schoolId, LocalDate.now().plusDays(7), registrar);
        AdmissionApplication extended = applications.get(chi.getId(), schoolId);
        assertThat(extended.getOfferLapsedAt()).isNull();
        assertThat(extended.getOfferRespondBy()).isEqualTo(LocalDate.now().plusDays(7));
        assertThat(seat(intake).free()).isZero();
    }

    @Test
    void guardianIsRemindedOnceBeforeTheOfferRunsOut() {
        AdmissionIntake intake = intake(Map.of(), false);
        AdmissionApplication a = atOffer(intake, "Dayo", 70);
        applications.issueOffer(a.getId(), schoolId, LocalDate.now().plusDays(1), registrar);
        AdmissionApplication offered = applications.get(a.getId(), schoolId);
        // Issued today: no reminder straight away
        assertThat(applications.sweepOffer(a.getId(), LocalDate.now())).isEqualTo(AdmissionApplicationService.OfferSweep.NONE);
        offered.setOfferIssuedAt(java.time.LocalDateTime.now().minusDays(5));
        applicationRepo.saveAndFlush(offered);
        assertThat(applications.sweepOffer(a.getId(), LocalDate.now())).isEqualTo(AdmissionApplicationService.OfferSweep.REMINDED);
        assertThat(applications.sweepOffer(a.getId(), LocalDate.now())).isEqualTo(AdmissionApplicationService.OfferSweep.NONE);
        assertThat(messages.findByApplicationIdOrderByCreatedAtAsc(a.getId())).extracting(AdmissionMessage::getSubject)
                .containsOnlyOnce("Reminder: please answer the offer of admission");
        assertThat(applications.openOfferIds()).contains(a.getId());
    }

    // ---- Exemption, new test dates and resits -----------------------------------------

    @Test
    void schoolAdminCanExemptATransferFromTheTest() {
        AdmissionIntake intake = intake(Map.of(), false);
        AdmissionApplication a = atTest(intake, "Efe");
        assertThatThrownBy(() -> applications.exemptFromTest(a.getId(), schoolId, "TRANSFER", "Report card from FGC Enugu", registrar))
                .hasMessage("Only the School Admin can exempt an applicant from the entrance test.");
        assertThatThrownBy(() -> applications.exemptFromTest(a.getId(), schoolId, "CHEAT", "x", admin)).hasMessageContaining("Pick why");
        assertThatThrownBy(() -> applications.exemptFromTest(a.getId(), schoolId, "TRANSFER", "  ", admin)).hasMessage("Give the reason for the exemption.");

        applications.exemptFromTest(a.getId(), schoolId, "transfer", "Report card from FGC Enugu, JSS 1 first term", admin);
        AdmissionApplication exempt = applications.get(a.getId(), schoolId);
        assertThat(exempt.isTestExempt()).isTrue();
        assertThat(exempt.getTestExemptKind()).isEqualTo("TRANSFER");
        assertThat(applications.stageOf(exempt).type()).isEqualTo(PipelineStage.Type.OFFER);
        AdmissionResponses.ApplicationDetail detail = views.detail(exempt, false);
        assertThat(detail.application().exemption().label()).isEqualTo("Transfer with previous school results");
        assertThat(detail.application().waitlistPosition()).isEqualTo(1);
        applications.issueOffer(a.getId(), schoolId, null, registrar);
        assertThat(applications.get(a.getId(), schoolId).getStatus()).isEqualTo(AdmissionApplication.Status.OFFERED);
    }

    @Test
    void candidatesCanBeMovedToANewDateOrAllowedAResitWithTheirHistoryKept() {
        AdmissionIntake intake = intake(Map.of(), false);
        EntranceTestPaper first = paperTest(intake, "Saturday sitting");
        EntranceTestPaper second = paperTest(intake, "Mop-up sitting");
        EntranceTestPaper third = paperTest(intake, "Final sitting");
        AdmissionApplication moved = atTest(intake, "Femi");
        AdmissionApplication noShow = atTest(intake, "Gbenga");
        tests.schedule(first.getId(), schoolId, List.of(moved.getId(), noShow.getId()), registrar);

        // Absent: a registrar can give a new date, with a reason
        tests.markAbsent(first.getId(), schoolId, moved.getId(), registrar);
        assertThatThrownBy(() -> tests.reschedule(first.getId(), schoolId, moved.getId(), second.getId(), " ", registrar))
                .hasMessage("Give the reason for the new test date.");
        assertThatThrownBy(() -> tests.reschedule(first.getId(), schoolId, moved.getId(), first.getId(), "Sick", registrar))
                .hasMessage("Pick a different test paper (another date).");
        tests.reschedule(first.getId(), schoolId, moved.getId(), second.getId(), "Malaria on the test day (hospital note)", registrar);
        CandidateSitting s = sittings.findByApplicationId(moved.getId()).orElseThrow();
        assertThat(s.getPaperId()).isEqualTo(second.getId());
        assertThat(s.getStatus()).isEqualTo(CandidateSitting.Status.SCHEDULED);
        assertThat(s.attempts()).singleElement().satisfies(p -> {
            assertThat(p.kind()).isEqualTo("RESCHEDULE");
            assertThat(p.status()).isEqualTo(CandidateSitting.Status.ABSENT);
            assertThat(p.paperName()).isEqualTo("JSS 1 Entrance Test – 2027/2028 First Term – Saturday sitting");
        });
        assertThat(messages.findByApplicationIdOrderByCreatedAtAsc(moved.getId())).extracting(AdmissionMessage::getSubject)
                .contains("Entrance test: new date and exam slip");

        // The no-show is closed as "not admitted" when the first paper's results are published...
        tests.markAbsent(first.getId(), schoolId, noShow.getId(), registrar);
        tests.setStatus(first.getId(), schoolId, EntranceTestPaper.Status.CLOSED, admin);
        tests.publishResults(first.getId(), schoolId, "PUBLISH", admin);
        assertThat(applications.get(noShow.getId(), schoolId).getStatus()).isEqualTo(AdmissionApplication.Status.NOT_ADMITTED);
        // ...and only the School Admin can reopen it for a new date
        assertThatThrownBy(() -> tests.reschedule(first.getId(), schoolId, noShow.getId(), third.getId(), "Flood on the road", registrar))
                .hasMessage("Only the School Admin can reopen an application closed for absence.");
        tests.reschedule(first.getId(), schoolId, noShow.getId(), third.getId(), "Flood on the road", admin);
        assertThat(applications.get(noShow.getId(), schoolId).getStatus()).isEqualTo(AdmissionApplication.Status.IN_PROGRESS);

        // Femi writes the second paper, then the power fails: a resit needs the School Admin; earlier scores are kept
        tests.setStatus(second.getId(), schoolId, EntranceTestPaper.Status.CLOSED, admin);
        tests.setPaperScore(second.getId(), schoolId, moved.getId(), new AdmissionRequests.PaperScore("sec-eng", 12));
        assertThat(sittings.findByApplicationId(moved.getId()).orElseThrow().getStatus()).isEqualTo(CandidateSitting.Status.SUBMITTED);
        assertThatThrownBy(() -> tests.reschedule(second.getId(), schoolId, moved.getId(), third.getId(), "Power failure", registrar))
                .hasMessage("Only the School Admin can allow a resit.");
        tests.reschedule(second.getId(), schoolId, moved.getId(), third.getId(), "Power failure during the test", admin);
        CandidateSitting resit = sittings.findByApplicationId(moved.getId()).orElseThrow();
        assertThat(resit.getPaperId()).isEqualTo(third.getId());
        assertThat(resit.getPaperScores()).isEmpty();
        assertThat(resit.attempts()).extracting(CandidateSitting.PreviousAttempt::kind).containsExactly("RESCHEDULE", "RESIT");
        assertThat(resit.attempts().get(1).paperScores()).containsEntry("sec-eng", 12);
        assertThat(views.detail(applications.get(moved.getId(), schoolId), false).application().sitting().previousAttempts()).hasSize(2);

        // An exempt applicant is never pulled back into the test
        AdmissionApplication exempted = atTest(intake, "Hauwa");
        exempt(exempted);
        assertThat(tests.eligible(third.getId(), schoolId)).extracting(AdmissionApplication::getId).doesNotContain(exempted.getId());
    }

    // ---- Correcting an applicant's details ---------------------------------------------

    @Test
    void staffCanCorrectDetailsButTheClassOnlyBeforeATest() {
        AdmissionIntake intake = intake(Map.of(), false);
        AdmissionApplication a = applications.register(tenantId, schoolId, register(intake.getId(), "Jide"), registrar);
        AdmissionApplication other = applications.register(tenantId, schoolId, register(intake.getId(), "Kemi"), registrar);

        // Name, guardian email and class corrected before any test
        AdmissionApplication fixed = applications.updateDetails(a.getId(), schoolId, update(a, "Babajide", "JSS 2", "new@example.com"), registrar);
        assertThat(fixed.getFirstName()).isEqualTo("Babajide");
        assertThat(fixed.getLevel()).isEqualTo("JSS 2");
        assertThat(fixed.getGuardianEmail()).isEqualTo("new@example.com");
        assertThat(views.detail(fixed, false).events()).extracting(AdmissionResponses.Event::text)
                .anyMatch(t -> t.startsWith("Details corrected: class (JSS 1 to JSS 2), name, guardian email"));
        // Nothing changed: no new history entry
        int events = views.detail(fixed, false).events().size();
        applications.updateDetails(a.getId(), schoolId, update(fixed, "Babajide", "JSS 2", "new@example.com"), registrar);
        assertThat(views.detail(applications.get(a.getId(), schoolId), false).events()).hasSize(events);

        // Cannot become a copy of another applicant in the intake
        assertThatThrownBy(() -> applications.updateDetails(a.getId(), schoolId, update(fixed, "Kemi", "JSS 1", "new@example.com"), registrar))
                .hasMessageContaining("already has an application in this intake");

        // Once scheduled for a test, the class is fixed but other details can still be corrected
        applications.setDocuments(other.getId(), schoolId, new AdmissionRequests.Documents(true, true, true), registrar);
        applications.advance(other.getId(), schoolId, registrar);
        EntranceTestPaper paper = paperTest(intake, "Saturday sitting");
        tests.schedule(paper.getId(), schoolId, List.of(other.getId()), registrar);
        assertThatThrownBy(() -> applications.updateDetails(other.getId(), schoolId, update(other, "Kemi", "JSS 2", "emeka@example.com"), registrar))
                .hasMessageContaining("The class can only be changed before");
        applications.updateDetails(other.getId(), schoolId, update(other, "Oluwakemi", "JSS 1", "emeka@example.com"), registrar);
        assertThat(applications.get(other.getId(), schoolId).getFirstName()).isEqualTo("Oluwakemi");

        // Closed applications are not edited
        applications.withdraw(a.getId(), schoolId, "Duplicate entry", registrar);
        assertThatThrownBy(() -> applications.updateDetails(a.getId(), schoolId, update(fixed, "Jide", "JSS 2", "new@example.com"), registrar))
                .hasMessageContaining("closed");
    }

    @Test
    void guardianPhoneAndEmailAreCheckedWhenRegisteringNotOnlyAtEnrolment() {
        AdmissionIntake intake = intake(Map.of(), false);
        // A staff member already has the phone the form uses (+2348031234567)
        users.saveAndFlush(com.school.attendance.user.entity.User.builder().email("teacher@school.ng").firstName("Tola").lastName("Ade")
                .phone("+2348031234567").keycloakId(UUID.randomUUID().toString()).tenantId(tenantId).isPlatformAdmin(false).build());
        assertThatThrownBy(() -> applications.register(tenantId, schoolId, register(intake.getId(), "Lola"), registrar))
                .isInstanceOf(com.school.attendance.common.exception.DuplicateResourceException.class)
                .hasMessageContaining("+2348031234567 is already used by another account");

        // The guardian of an enrolled sibling (same email, this tenant) is linked, so the shared phone is fine
        users.saveAndFlush(com.school.attendance.user.entity.User.builder().email("emeka@example.com").firstName("Emeka").lastName("Okafor")
                .phone("+2348039999999").keycloakId(UUID.randomUUID().toString()).tenantId(tenantId).isPlatformAdmin(false).build());
        AdmissionApplication sibling = applications.register(tenantId, schoolId, register(intake.getId(), "Lola"), registrar);
        assertThat(views.detail(sibling, false).guardianAccountProblem()).isNull();

        // An existing application whose phone was taken later is flagged before enrolment
        AdmissionApplication flagged = applications.get(sibling.getId(), schoolId);
        flagged.setGuardianEmail("new.parent@example.com");
        applicationRepo.saveAndFlush(flagged);
        assertThat(views.detail(flagged, false).guardianAccountProblem()).contains("already used by another account");
        // Correcting the details requires a free number
        assertThatThrownBy(() -> applications.updateDetails(flagged.getId(), schoolId, update(flagged, "Lola", "JSS 1", "new.parent@example.com"), registrar))
                .hasMessageContaining("already used by another account");

        // An email that belongs to another organisation is refused
        users.saveAndFlush(com.school.attendance.user.entity.User.builder().email("other@org.ng").firstName("A").lastName("B")
                .phone("+2348030000001").keycloakId(UUID.randomUUID().toString()).tenantId(UUID.randomUUID()).isPlatformAdmin(false).build());
        assertThatThrownBy(() -> applications.updateDetails(flagged.getId(), schoolId, update(flagged, "Lola", "JSS 1", "other@org.ng"), registrar))
                .hasMessageContaining("registered to another organisation");
    }

    private static AdmissionRequests.UpdateApplicant update(AdmissionApplication a, String firstName, String level, String email) {
        return new AdmissionRequests.UpdateApplicant(SchoolSection.JUNIOR_SECONDARY, level, firstName, a.getLastName(), a.getDateOfBirth(), a.getGender(),
                a.getPriorSchool(), a.getAdmissionType(), new AdmissionRequests.Guardian(a.getGuardianFirstName(), a.getGuardianLastName(),
                a.getGuardianRelationship(), a.getGuardianPhone(), email));
    }

    // ---- Audit log --------------------------------------------------------------------

    @Test
    void admissionDecisionsAreWrittenToTheAuditLogAfterTheyAreSaved() {
        AdmissionIntake intake = intake(Map.of(), false);
        AdmissionApplication a = atOffer(intake, "Ifeoma", 75);
        applications.issueOffer(a.getId(), schoolId, null, registrar);
        applications.withdraw(a.getId(), schoolId, "Guardian chose a boarding school", admin);
        // Nothing is written until the action is committed
        assertThat(auditLogs.findAll()).noneMatch(l -> a.getId().equals(l.getAffectedEntityId()));
        org.springframework.test.context.transaction.TestTransaction.flagForCommit();
        org.springframework.test.context.transaction.TestTransaction.end();

        List<com.school.attendance.audit.entity.AuditLog> logs = auditLogs.findAll().stream().filter(l -> a.getId().equals(l.getAffectedEntityId())).toList();
        assertThat(logs).extracting(com.school.attendance.audit.entity.AuditLog::getEventTitle)
                .containsExactlyInAnyOrder("Admission offer issued", "Application withdrawn");
        assertThat(logs).allSatisfy(l -> {
            assertThat(l.getTenantId()).isEqualTo(tenantId);
            assertThat(l.getSchoolId()).isEqualTo(schoolId);
            assertThat(l.getCategory()).isEqualTo(com.school.attendance.audit.enums.AuditLogCategory.ADMISSION_DECISION);
        });
        assertThat(logs).filteredOn(l -> l.getEventTitle().equals("Application withdrawn")).singleElement()
                .satisfies(l -> {
                    assertThat(l.getUserName()).isEqualTo("Mr. Admin");
                    assertThat(l.getUserRole()).isEqualTo("SCHOOL_ADMIN");
                    assertThat(l.getEventDescription()).contains("Guardian chose a boarding school");
                });
    }

    private AdmissionRequests.SaveIntake save(String label, UUID sessionId, UUID termId, LocalDate opens, LocalDate closes,
                                              Map<String, Integer> seats, Boolean legacy) {
        return new AdmissionRequests.SaveIntake(label, sessionId, termId, List.of(SchoolSection.JUNIOR_SECONDARY), opens, closes,
                AdmissionIntake.Status.OPEN, seats, null, legacy);
    }

    @Test
    void anIntakeBelongsToASessionOfTheCalendarAndItsDatesFollowTheJoiningTerm() {
        AdmissionIntake intake = intakes.create(tenantId, schoolId, save(null, nextSession.getId(), null,
                LocalDate.now(), LocalDate.now().plusDays(30), null, null), admin);
        assertThat(intake.getSession()).isEqualTo("2027/2028");
        // The name is built from the session and joining term, so it always says what the intake is for
        assertThat(intake.getName()).isEqualTo("2027/2028 First Term Intake");
        // Editing an intake without changing its session or term keeps its name (it doesn't clash with itself)
        assertThat(intakes.update(intake.getId(), schoolId, save(null, nextSession.getId(), firstTerm.getId(),
                LocalDate.now(), LocalDate.now().plusDays(25), null, null), admin).getName()).isEqualTo("2027/2028 First Term Intake");
        // A second intake for the same term needs a label to tell it apart
        assertThatThrownBy(() -> intakes.create(tenantId, schoolId, save(null, nextSession.getId(), null,
                LocalDate.now(), LocalDate.now().plusDays(30), null, null), admin))
                .hasMessageContaining("Another intake is already called");
        assertThat(intakes.create(tenantId, schoolId, save("second batch", nextSession.getId(), null,
                LocalDate.now(), LocalDate.now().plusDays(30), null, null), admin).getName())
                .isEqualTo("2027/2028 First Term Intake – second batch");
        // The label can't repeat (or contradict) the session or term
        assertThatThrownBy(() -> intakes.create(tenantId, schoolId, save("2025/2026 batch", nextSession.getId(), null,
                LocalDate.now(), LocalDate.now().plusDays(30), null, null), admin))
                .hasMessageContaining("Leave the session out of the label");
        assertThat(intake.getTermId()).isEqualTo(firstTerm.getId());
        var view = intakes.response(intake);
        assertThat(view.termName()).isEqualTo("First Term");
        assertThat(view.sessionStatus()).isEqualTo("UPCOMING");

        // A mid-year intake joins the Second Term
        var second = termRepo.findBySessionIdOrderBySequenceAsc(nextSession.getId()).get(1);
        AdmissionIntake midYear = intakes.create(tenantId, schoolId, save(null, nextSession.getId(), second.getId(),
                second.getStartDate(), second.getEndDate(), null, null), admin);
        // With no session before it, an intake opens at most 12 months before its term
        assertThatThrownBy(() -> intakes.create(tenantId, schoolId, save("early", nextSession.getId(), second.getId(),
                second.getStartDate().minusMonths(12).minusDays(1), second.getEndDate(), null, null), admin))
                .hasMessageContaining("12 months before the joining term starts");
        // Admissions for the following session run during this one, from its first day
        var following = calendarSession("2028/2029", nextSession.getStartDate().plusDays(330),
                com.school.attendance.academiccalendar.entity.SessionStatus.UPCOMING);
        var followingFirst = termRepo.findBySessionIdOrderBySequenceAsc(following.getId()).get(0);
        assertThat(intakes.create(tenantId, schoolId, save(null, following.getId(), null,
                nextSession.getStartDate(), LocalDate.now().plusDays(30), null, null), admin).getOpensOn())
                .isEqualTo(nextSession.getStartDate());
        assertThatThrownBy(() -> intakes.create(tenantId, schoolId, save("too early", following.getId(), null,
                nextSession.getStartDate().minusDays(1), followingFirst.getEndDate(), null, null), admin))
                .hasMessageContaining("can't open before")
                .hasMessageContaining("start of the 2027/2028 session");
        assertThat(midYear.getTermId()).isEqualTo(second.getId());
        assertThat(midYear.getName()).isEqualTo("2027/2028 Second Term Intake");

        // Not in the calendar, closing after the joining term, an ended session
        assertThatThrownBy(() -> intakes.create(tenantId, schoolId, save("x", UUID.randomUUID(), null, LocalDate.now(), LocalDate.now(), null, null), admin))
                .isInstanceOf(com.school.attendance.common.exception.FieldValidationException.class)
                .hasMessageContaining("Pick a session from your school's academic calendar");
        assertThatThrownBy(() -> intakes.create(tenantId, schoolId, save("x", nextSession.getId(), null, LocalDate.now(),
                firstTerm.getEndDate().plusDays(1), null, null), admin))
                .hasMessageContaining("Applications must close by the end of First Term");
        var past = calendarSession("2020/2021", LocalDate.now().minusYears(5), com.school.attendance.academiccalendar.entity.SessionStatus.ARCHIVED);
        assertThatThrownBy(() -> intakes.create(tenantId, schoolId, save("x", past.getId(), null, LocalDate.now(), LocalDate.now(), null, null), admin))
                .hasMessageContaining("is over");

        // Another tenant can't reach this school's intake
        when(ctx.getCurrentTenantId()).thenReturn(Optional.of(UUID.randomUUID()));
        assertThat(intakes.list(schoolId)).isEmpty();
        assertThatThrownBy(() -> intakes.get(intake.getId(), schoolId)).hasMessageContaining("Intake not found");
    }

    @Test
    void aLegacyIntakeHoldsOldRecordsOnly() {
        var past = calendarSession("2019/2020", LocalDate.now().minusYears(6), com.school.attendance.academiccalendar.entity.SessionStatus.ARCHIVED);
        AdmissionIntake legacy = intakes.create(tenantId, schoolId, save(null, past.getId(), null,
                null, null, Map.of("JSS 1", 40), true), admin);
        assertThat(legacy.isLegacy()).isTrue();
        assertThat(legacy.getName()).isEqualTo("2019/2020 First Term Admissions (imported)");
        assertThat(legacy.getStatus()).isEqualTo(AdmissionIntake.Status.CLOSED);
        assertThat(legacy.getSeats()).isEmpty();
        assertThat(legacy.getOpensOn()).isNull();

        assertThatThrownBy(() -> applications.register(tenantId, schoolId, register(legacy.getId(), "Ngozi"), registrar))
                .hasMessageContaining("legacy intake");
    }

    @Test
    void oldTypedNamesKeepOnlyTheirDistinguishingWords() {
        assertThat(AdmissionIntakeService.labelFromOldName("2027/2028 intake session", "2027/2028", "First Term")).isNull();
        assertThat(AdmissionIntakeService.labelFromOldName("2027/2028 First Intake", "2027/2028", "First Term")).isNull();
        assertThat(AdmissionIntakeService.labelFromOldName("2027/2028 second batch admission intake", "2027/2028", "First Term"))
                .isEqualTo("Second batch admission");
    }

    private AdmissionIntake intake(Map<String, Integer> seats, boolean autoOffer) {
        return intakes.create(tenantId, schoolId, intakeRequest(seats, autoOffer), admin);
    }

    private AdmissionRequests.SaveIntake intakeRequest(Map<String, Integer> seats, boolean autoOffer) {
        return new AdmissionRequests.SaveIntake(null, nextSession.getId(), null, List.of(SchoolSection.JUNIOR_SECONDARY),
                LocalDate.now().minusDays(5), LocalDate.now().plusDays(30), AdmissionIntake.Status.OPEN, seats, autoOffer, null);
    }

    private AdmissionSeats.ClassSeats seat(AdmissionIntake intake) {
        applicationRepo.flush();
        return seatsService.summary(intakes.get(intake.getId(), schoolId)).stream().filter(c -> c.level().equals("JSS 1")).findFirst().orElseThrow();
    }

    /** Registered, documents done, at the entrance test stage. */
    private AdmissionApplication atTest(AdmissionIntake intake, String name) {
        AdmissionApplication a = applications.register(tenantId, schoolId, register(intake.getId(), name), registrar);
        applications.setDocuments(a.getId(), schoolId, new AdmissionRequests.Documents(true, true, true), registrar);
        return applications.advance(a.getId(), schoolId, registrar);
    }

    /** At the admission offer stage with a published result of {@code pct}% (null: no result yet). */
    private AdmissionApplication atOffer(AdmissionIntake intake, String name, Integer pct) {
        AdmissionApplication a = atTest(intake, name);
        if (pct == null) return a;
        a.setResult(new TestResult(UUID.randomUUID(), pct, 100, pct, 50, true, List.of(), java.time.LocalDateTime.now(), "Mr. Admin"));
        a.setStageId("stg-offer");
        return applicationRepo.saveAndFlush(a);
    }

    private void exempt(AdmissionApplication a) {
        applications.exemptFromTest(a.getId(), schoolId, "SIBLING", "Brother is in JSS 3", admin);
    }

    private AdmissionRequests.SavePaper writtenPaper(AdmissionIntake intake, String label, LocalDate date) {
        return new AdmissionRequests.SavePaper(intake.getId(), label, SchoolSection.JUNIOR_SECONDARY, "JSS 1", EntranceTestPaper.Mode.PAPER,
                EntranceTestPaper.Venue.SCHOOL, date, LocalTime.of(9, 0), 60, null, 50, false,
                List.of(new TestSection("sec-eng", "ENG", TestSection.Selection.FIXED, List.of(), 0, 0, 40)));
    }

    /** Names are unique per intake; the date sits between today/the intake's opening and the end of the joining term. */
    private void assertPaperRules(AdmissionIntake intake) {
        assertThatThrownBy(() -> tests.create(tenantId, schoolId, writtenPaper(intake, null, LocalDate.now())))
                .hasMessageContaining("already exists in this intake");
        assertThatThrownBy(() -> tests.create(tenantId, schoolId, writtenPaper(intake, "JSS1 batch", LocalDate.now())))
                .hasMessageContaining("Leave the class out of the label");
        assertThatThrownBy(() -> tests.create(tenantId, schoolId, writtenPaper(intake, "Late", LocalDate.now().minusDays(1))))
                .hasMessageContaining("can't be in the past");
        assertThatThrownBy(() -> tests.create(tenantId, schoolId, writtenPaper(intake, "Late", firstTerm.getEndDate().plusDays(1))))
                .hasMessageContaining("must be by the end of First Term");
        // Before the intake opens: an intake opening next week, a test tomorrow
        AdmissionIntake later = intakes.create(tenantId, schoolId, save("Late round", nextSession.getId(), null,
                LocalDate.now().plusDays(7), LocalDate.now().plusDays(20), null, null), admin);
        assertThatThrownBy(() -> tests.create(tenantId, schoolId, writtenPaper(later, null, LocalDate.now().plusDays(1))))
                .hasMessageContaining("can't be before " + later.getName() + " opens");
    }

    /** A scheduled (published) written paper test for JSS 1 in the intake. */
    private EntranceTestPaper paperTest(AdmissionIntake intake, String name) {
        EntranceTestPaper p = tests.create(tenantId, schoolId, new AdmissionRequests.SavePaper(intake.getId(), name, SchoolSection.JUNIOR_SECONDARY,
                "JSS 1", EntranceTestPaper.Mode.PAPER, EntranceTestPaper.Venue.SCHOOL, LocalDate.now().plusDays(3), LocalTime.of(9, 0), 60,
                null, 50, false, List.of(new TestSection("sec-eng", "ENG", TestSection.Selection.FIXED, List.of(), 0, 0, 40))));
        return tests.setStatus(p.getId(), schoolId, EntranceTestPaper.Status.PUBLISHED, admin);
    }

    // ---- helpers

    private AdmissionQuestion question(String subject, String text, AdmissionQuestion.Type type, String correct, int marks) {
        return bank.create(tenantId, null, saveQ(subject, text, type, correct, marks), admin);
    }

    @Test
    void offerLinkExpiresAndLocks() {
        AdmissionApplication a = AdmissionApplication.builder().status(AdmissionApplication.Status.OFFERED)
                .offerRespondBy(java.time.LocalDate.now()).offerFailedChecks(4).build();
        assertThat(OfferPortalService.state(a)).isEqualTo(OfferPortalService.OfferState.OPEN);
        a.setOfferFailedChecks(5);
        assertThat(OfferPortalService.state(a)).isEqualTo(OfferPortalService.OfferState.LOCKED);
        a.setOfferFailedChecks(0);
        a.setOfferRespondBy(java.time.LocalDate.now().minusDays(1));
        assertThat(OfferPortalService.state(a)).isEqualTo(OfferPortalService.OfferState.EXPIRED);
        a.setStatus(AdmissionApplication.Status.WITHDRAWN);
        assertThat(OfferPortalService.state(a)).isEqualTo(OfferPortalService.OfferState.CLOSED);
    }

    @Test
    void approveAllByTierSkipsQuestionsWithoutAClass() {
        AdmissionQuestion jss1 = bank.create(tenantId, schoolId, saveQ("MTH", "JSS pending one", AdmissionQuestion.Type.SINGLE, "a", 1), registrar);
        AdmissionQuestion jss2 = bank.create(tenantId, schoolId, saveQ("ENG", "JSS pending two", AdmissionQuestion.Type.SINGLE, "b", 1, "JSS 2"), registrar);
        AdmissionQuestion noClass = bank.create(tenantId, schoolId, saveQ("ENG", "Old JSS question", AdmissionQuestion.Type.SINGLE, "b", 1), registrar);
        noClass.setLevel(null);
        questionRepo.saveAndFlush(noClass);
        AdmissionRequests.SaveQuestion p = saveQ("MTH", "Primary pending", AdmissionQuestion.Type.SINGLE, "a", 1, "Primary 3");
        AdmissionQuestion primary = bank.create(tenantId, schoolId, new AdmissionRequests.SaveQuestion(p.subject(), SchoolSection.PRIMARY, p.level(),
                p.type(), p.text(), p.options(), p.correct(), p.marks(), p.difficulty(), false), registrar);
        AdmissionQuestion draft = bank.create(tenantId, schoolId, new AdmissionRequests.SaveQuestion("GK", SchoolSection.JUNIOR_SECONDARY, "JSS 1",
                p.type(), "Still a draft", p.options(), p.correct(), 1, p.difficulty(), true), registrar);

        assertThat(bank.approveAll(tenantId, SchoolSection.JUNIOR_SECONDARY)).isEqualTo(new AdmissionResponses.ApproveAllResult(2, 1));
        assertThat(status(jss1)).isEqualTo(AdmissionQuestion.Status.APPROVED);
        assertThat(status(jss2)).isEqualTo(AdmissionQuestion.Status.APPROVED);
        assertThat(status(noClass)).isEqualTo(AdmissionQuestion.Status.PENDING);
        assertThat(status(primary)).isEqualTo(AdmissionQuestion.Status.PENDING);
        assertThat(status(draft)).isEqualTo(AdmissionQuestion.Status.DRAFT);

        // All tiers: only the Primary one is left to approve; another tenant's bank is untouched
        assertThat(bank.approveAll(UUID.randomUUID(), null)).isEqualTo(new AdmissionResponses.ApproveAllResult(0, 0));
        assertThat(bank.approveAll(tenantId, null)).isEqualTo(new AdmissionResponses.ApproveAllResult(1, 1));
        assertThat(status(primary)).isEqualTo(AdmissionQuestion.Status.APPROVED);
    }

    private AdmissionQuestion.Status status(AdmissionQuestion q) {
        questionRepo.flush();
        return questionRepo.findById(q.getId()).orElseThrow().getStatus();
    }

    private static AdmissionRequests.SaveQuestion saveQ(String subject, String text, AdmissionQuestion.Type type, String correct, int marks) {
        return saveQ(subject, text, type, correct, marks, "JSS 1");
    }

    private static AdmissionRequests.SaveQuestion saveQ(String subject, String text, AdmissionQuestion.Type type, String correct, int marks,
                                                        String level) {
        List<AdmissionRequests.Option> options = type == AdmissionQuestion.Type.TRUE_FALSE
                ? List.of(new AdmissionRequests.Option("a", "True"), new AdmissionRequests.Option("b", "False"))
                : List.of(new AdmissionRequests.Option("a", "One"), new AdmissionRequests.Option("b", "Two"),
                new AdmissionRequests.Option("c", "Three"), new AdmissionRequests.Option("d", "Four"));
        return new AdmissionRequests.SaveQuestion(subject, SchoolSection.JUNIOR_SECONDARY, level, type, text, options, List.of(correct),
                marks, AdmissionQuestion.Difficulty.EASY, false);
    }

    private static AdmissionRequests.RegisterApplicant register(UUID intakeId, String firstName) {
        return new AdmissionRequests.RegisterApplicant(intakeId, SchoolSection.JUNIOR_SECONDARY, "JSS 1", firstName, "Okafor",
                LocalDate.now().minusYears(11), "FEMALE", "Bright Stars Primary", "FRESH_INTAKE",
                new AdmissionRequests.Guardian("Emeka", "Okafor", "FATHER", "08031234567", "emeka@example.com"),
                new AdmissionRequests.Documents(false, false, false));
    }
}
