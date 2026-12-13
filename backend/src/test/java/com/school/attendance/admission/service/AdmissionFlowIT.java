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
@Import({AdmissionPipelineService.class, AdmissionIntakeService.class, QuestionBankService.class, AdmissionApplicationService.class,
        EntranceTestService.class, ExamPortalService.class, OfferPortalService.class, AdmissionJournal.class, AdmissionViews.class})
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

    final UUID tenantId = UUID.randomUUID();
    final UUID schoolId = UUID.randomUUID();
    final Actor admin = new Actor(UUID.randomUUID(), "Mr. Admin", true);
    final Actor registrar = new Actor(UUID.randomUUID(), "Mrs. Registrar", false);

    @BeforeEach
    void school() {
        School school = School.builder().name("Covenant Junior Secondary").tenantId(tenantId)
                .educationalTiers(new HashSet<>(Set.of(EducationalTier.JUNIOR_SECONDARY, EducationalTier.PRIMARY))).build();
        when(schoolRepository.findById(any())).thenReturn(Optional.of(school));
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
        AdmissionIntake intake = intakes.create(tenantId, schoolId, new AdmissionRequests.SaveIntake("2027/2028 First Intake", "2027/2028",
                List.of(SchoolSection.JUNIOR_SECONDARY), LocalDate.now().minusDays(5), LocalDate.now().plusDays(30), AdmissionIntake.Status.OPEN));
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
        EntranceTestPaper paper = tests.create(tenantId, schoolId, new AdmissionRequests.SavePaper(intake.getId(), "JSS 1 Common Entrance",
                SchoolSection.JUNIOR_SECONDARY, "JSS 1", EntranceTestPaper.Mode.CBT, EntranceTestPaper.Venue.SCHOOL,
                LocalDate.now(), LocalTime.of(9, 0), 60, "Answer every question.", 50, true, List.of(
                new TestSection("sec-eng", "ENG", TestSection.Selection.FIXED, List.of(q1.getId(), q2.getId()), 0, 0, 0),
                new TestSection("sec-mth", "MTH", TestSection.Selection.RANDOM, List.of(), 2, 3, 0))));
        assertThat(tests.problems(paper)).isEmpty();
        assertThat(tests.maxMarks(paper)).isEqualTo(10);
        EntranceTestPaper other = tests.create(tenantId, schoolId, new AdmissionRequests.SavePaper(intake.getId(), "Wrong class picks",
                SchoolSection.JUNIOR_SECONDARY, "jss1", EntranceTestPaper.Mode.CBT, EntranceTestPaper.Venue.SCHOOL,
                LocalDate.now(), LocalTime.of(9, 0), 60, null, 50, true, List.of(
                new TestSection("sec-m", "MTH", TestSection.Selection.FIXED, List.of(jss2.getId()), 0, 0, 0),
                new TestSection("sec-e", "ENG", TestSection.Selection.RANDOM, List.of(), 3, 1, 0))));
        assertThat(other.getLevel()).isEqualTo("JSS 1");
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

        assertThatThrownBy(() -> applications.requireReadyForEnrolment(app.getId(), schoolId, SchoolSection.JUNIOR_SECONDARY, registrar))
                .hasMessage("Only the School Admin can confirm enrolment.");
        assertThatThrownBy(() -> applications.requireReadyForEnrolment(app.getId(), schoolId, SchoolSection.PRIMARY, admin))
                .hasMessageContaining("applied for");
        AdmissionApplication ready = applications.requireReadyForEnrolment(app.getId(), schoolId, SchoolSection.JUNIOR_SECONDARY, admin);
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
