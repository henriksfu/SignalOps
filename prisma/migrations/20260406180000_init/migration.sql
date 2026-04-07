-- Create enums
CREATE TYPE "MonitorStatus" AS ENUM ('UP', 'DEGRADED', 'DOWN', 'PAUSED');
CREATE TYPE "IncidentStatus" AS ENUM ('OPEN', 'RESOLVED');
CREATE TYPE "AlertType" AS ENUM ('DOWN', 'RECOVERY', 'TEST');
CREATE TYPE "CheckOutcome" AS ENUM ('SUCCESS', 'SOFT_FAILURE', 'HARD_FAILURE');
CREATE TYPE "HttpMethod" AS ENUM ('GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS');
CREATE TYPE "ExpectedStatusMode" AS ENUM ('EXACT', 'RANGE');

CREATE TABLE "users" (
  "id" UUID PRIMARY KEY,
  "email" TEXT NOT NULL UNIQUE,
  "passwordHash" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE "alert_channels" (
  "id" UUID PRIMARY KEY,
  "userId" UUID NOT NULL,
  "name" TEXT NOT NULL,
  "provider" TEXT NOT NULL DEFAULT 'DISCORD',
  "webhookUrl" TEXT NOT NULL,
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "alert_channels_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE
);

CREATE UNIQUE INDEX "alert_channels_userId_name_key" ON "alert_channels" ("userId", "name");
CREATE INDEX "alert_channels_userId_isActive_idx" ON "alert_channels" ("userId", "isActive");

CREATE TABLE "monitors" (
  "id" UUID PRIMARY KEY,
  "userId" UUID NOT NULL,
  "alertChannelId" UUID,
  "name" TEXT NOT NULL,
  "targetUrl" TEXT NOT NULL,
  "method" "HttpMethod" NOT NULL DEFAULT 'GET',
  "expectedStatusMode" "ExpectedStatusMode" NOT NULL DEFAULT 'EXACT',
  "expectedStatusCode" INTEGER,
  "expectedStatusMin" INTEGER,
  "expectedStatusMax" INTEGER,
  "timeoutMs" INTEGER NOT NULL DEFAULT 5000,
  "intervalSeconds" INTEGER NOT NULL DEFAULT 60,
  "requestHeaders" JSONB,
  "requestBody" TEXT,
  "region" TEXT NOT NULL DEFAULT 'us-west-1',
  "isPaused" BOOLEAN NOT NULL DEFAULT false,
  "status" "MonitorStatus" NOT NULL DEFAULT 'UP',
  "failureThreshold" INTEGER NOT NULL DEFAULT 3,
  "recoveryThreshold" INTEGER NOT NULL DEFAULT 2,
  "consecutiveFailures" INTEGER NOT NULL DEFAULT 0,
  "consecutiveSuccesses" INTEGER NOT NULL DEFAULT 0,
  "consecutiveDegraded" INTEGER NOT NULL DEFAULT 0,
  "degradedLatencyMs" INTEGER NOT NULL DEFAULT 2500,
  "consecutiveDegradedThreshold" INTEGER NOT NULL DEFAULT 2,
  "lastCheckedAt" TIMESTAMP(3),
  "lastStatusChangeAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "monitors_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE,
  CONSTRAINT "monitors_alertChannelId_fkey"
    FOREIGN KEY ("alertChannelId") REFERENCES "alert_channels"("id") ON DELETE SET NULL
);

CREATE INDEX "monitors_userId_isPaused_status_idx" ON "monitors" ("userId", "isPaused", "status");
CREATE INDEX "monitors_lastCheckedAt_idx" ON "monitors" ("lastCheckedAt");

CREATE TABLE "monitor_check_results" (
  "id" UUID PRIMARY KEY,
  "monitorId" UUID NOT NULL,
  "checkedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "responseStatus" INTEGER,
  "latencyMs" INTEGER,
  "success" BOOLEAN NOT NULL,
  "outcome" "CheckOutcome" NOT NULL,
  "errorReason" TEXT,
  "errorCode" TEXT,
  "region" TEXT NOT NULL,
  "attempt" INTEGER NOT NULL DEFAULT 1,
  CONSTRAINT "monitor_check_results_monitorId_fkey"
    FOREIGN KEY ("monitorId") REFERENCES "monitors"("id") ON DELETE CASCADE
);

CREATE INDEX "monitor_check_results_monitorId_checkedAt_idx" ON "monitor_check_results" ("monitorId", "checkedAt" DESC);
CREATE INDEX "monitor_check_results_checkedAt_idx" ON "monitor_check_results" ("checkedAt");

CREATE TABLE "monitor_incidents" (
  "id" UUID PRIMARY KEY,
  "monitorId" UUID NOT NULL,
  "status" "IncidentStatus" NOT NULL DEFAULT 'OPEN',
  "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "resolvedAt" TIMESTAMP(3),
  "rootCause" TEXT,
  "startedCheckId" TEXT,
  "resolvedCheckId" TEXT,
  CONSTRAINT "monitor_incidents_monitorId_fkey"
    FOREIGN KEY ("monitorId") REFERENCES "monitors"("id") ON DELETE CASCADE
);

CREATE INDEX "monitor_incidents_monitorId_status_startedAt_idx" ON "monitor_incidents" ("monitorId", "status", "startedAt" DESC);

CREATE TABLE "notifications_sent" (
  "id" UUID PRIMARY KEY,
  "monitorId" UUID NOT NULL,
  "alertChannelId" UUID,
  "eventType" "AlertType" NOT NULL,
  "dedupeKey" TEXT NOT NULL,
  "payload" JSONB NOT NULL,
  "sentAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "notifications_sent_monitorId_fkey"
    FOREIGN KEY ("monitorId") REFERENCES "monitors"("id") ON DELETE CASCADE,
  CONSTRAINT "notifications_sent_alertChannelId_fkey"
    FOREIGN KEY ("alertChannelId") REFERENCES "alert_channels"("id") ON DELETE SET NULL
);

CREATE UNIQUE INDEX "notifications_sent_monitorId_dedupeKey_key" ON "notifications_sent" ("monitorId", "dedupeKey");
CREATE INDEX "notifications_sent_monitorId_eventType_sentAt_idx" ON "notifications_sent" ("monitorId", "eventType", "sentAt" DESC);

CREATE TABLE "monitor_state_transitions" (
  "id" UUID PRIMARY KEY,
  "monitorId" UUID NOT NULL,
  "fromStatus" "MonitorStatus",
  "toStatus" "MonitorStatus" NOT NULL,
  "reason" TEXT NOT NULL,
  "metadata" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "monitor_state_transitions_monitorId_fkey"
    FOREIGN KEY ("monitorId") REFERENCES "monitors"("id") ON DELETE CASCADE
);

CREATE INDEX "monitor_state_transitions_monitorId_createdAt_idx" ON "monitor_state_transitions" ("monitorId", "createdAt" DESC);
