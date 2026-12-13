-- The guardian answers the admission offer through a private link in the offer email.
-- Only a SHA-256 of the link's token is stored; the token itself is only in the email.
ALTER TABLE admission_applications
    ADD COLUMN IF NOT EXISTS offer_token_hash    VARCHAR(64),
    ADD COLUMN IF NOT EXISTS offer_issued_at     TIMESTAMP,
    ADD COLUMN IF NOT EXISTS offer_respond_by    DATE,
    ADD COLUMN IF NOT EXISTS offer_failed_checks INTEGER,
    ADD COLUMN IF NOT EXISTS offer_answered_at   TIMESTAMP,
    ADD COLUMN IF NOT EXISTS offer_answered_via  VARCHAR(20),
    ADD COLUMN IF NOT EXISTS offer_answered_by   VARCHAR(200),
    ADD COLUMN IF NOT EXISTS offer_answer_note   VARCHAR(500);

CREATE UNIQUE INDEX IF NOT EXISTS idx_admission_application_offer_token
    ON admission_applications (offer_token_hash) WHERE offer_token_hash IS NOT NULL;
