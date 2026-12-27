-- One subscriber list per site. Everyone already subscribed stays on the
-- Olympic Bluffs list. The old unique index on email alone is dropped in the
-- next migration, once no deployed code relies on it.
ALTER TABLE "newsletter_subscribers" ADD COLUMN "list" TEXT NOT NULL DEFAULT 'olympic-bluffs';

CREATE UNIQUE INDEX "newsletter_subscribers_email_list_key" ON "newsletter_subscribers"("email", "list");
CREATE INDEX "newsletter_subscribers_list_status_idx" ON "newsletter_subscribers"("list", "status");
DROP INDEX "newsletter_subscribers_status_idx";
