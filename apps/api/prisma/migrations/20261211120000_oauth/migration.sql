-- CreateTable
CREATE TABLE "OauthClient" (
    "id" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "secretHash" TEXT,
    "redirectUris" TEXT[],
    "grantTypes" TEXT[],
    "scopes" TEXT[],
    "isConfidential" BOOLEAN NOT NULL DEFAULT true,
    "revokedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "OauthClient_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OauthAuthorizationCode" (
    "id" TEXT NOT NULL,
    "codeHash" TEXT NOT NULL,
    "clientRecordId" TEXT NOT NULL,
    "adminUserId" TEXT NOT NULL,
    "redirectUri" TEXT NOT NULL,
    "scopes" TEXT[],
    "codeChallenge" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "consumedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "OauthAuthorizationCode_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OauthGrant" (
    "id" TEXT NOT NULL,
    "familyId" TEXT NOT NULL,
    "accessTokenHash" TEXT NOT NULL,
    "refreshTokenHash" TEXT,
    "clientRecordId" TEXT NOT NULL,
    "adminUserId" TEXT NOT NULL,
    "scopes" TEXT[],
    "accessExpiresAt" TIMESTAMP(3) NOT NULL,
    "refreshExpiresAt" TIMESTAMP(3),
    "accessRevokedAt" TIMESTAMP(3),
    "revokedAt" TIMESTAMP(3),
    "rotatedAt" TIMESTAMP(3),
    "reuseDetectedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "OauthGrant_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OauthAuditLog" (
    "id" TEXT NOT NULL,
    "clientId" TEXT,
    "adminUserId" TEXT,
    "action" TEXT NOT NULL,
    "method" TEXT NOT NULL,
    "path" TEXT NOT NULL,
    "statusCode" INTEGER,
    "ip" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "OauthAuditLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "OauthClient_clientId_key" ON "OauthClient"("clientId");

-- CreateIndex
CREATE INDEX "OauthClient_revokedAt_idx" ON "OauthClient"("revokedAt");

-- CreateIndex
CREATE UNIQUE INDEX "OauthAuthorizationCode_codeHash_key" ON "OauthAuthorizationCode"("codeHash");

-- CreateIndex
CREATE INDEX "OauthAuthorizationCode_clientRecordId_idx" ON "OauthAuthorizationCode"("clientRecordId");

-- CreateIndex
CREATE INDEX "OauthAuthorizationCode_expiresAt_idx" ON "OauthAuthorizationCode"("expiresAt");

-- CreateIndex
CREATE UNIQUE INDEX "OauthGrant_accessTokenHash_key" ON "OauthGrant"("accessTokenHash");

-- CreateIndex
CREATE UNIQUE INDEX "OauthGrant_refreshTokenHash_key" ON "OauthGrant"("refreshTokenHash");

-- CreateIndex
CREATE INDEX "OauthGrant_familyId_idx" ON "OauthGrant"("familyId");

-- CreateIndex
CREATE INDEX "OauthGrant_clientRecordId_idx" ON "OauthGrant"("clientRecordId");

-- CreateIndex
CREATE INDEX "OauthGrant_adminUserId_idx" ON "OauthGrant"("adminUserId");

-- CreateIndex
CREATE INDEX "OauthAuditLog_clientId_createdAt_idx" ON "OauthAuditLog"("clientId", "createdAt");

-- CreateIndex
CREATE INDEX "OauthAuditLog_action_createdAt_idx" ON "OauthAuditLog"("action", "createdAt");

-- AddForeignKey
ALTER TABLE "OauthAuthorizationCode" ADD CONSTRAINT "OauthAuthorizationCode_clientRecordId_fkey" FOREIGN KEY ("clientRecordId") REFERENCES "OauthClient"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OauthAuthorizationCode" ADD CONSTRAINT "OauthAuthorizationCode_adminUserId_fkey" FOREIGN KEY ("adminUserId") REFERENCES "AdminUser"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OauthGrant" ADD CONSTRAINT "OauthGrant_clientRecordId_fkey" FOREIGN KEY ("clientRecordId") REFERENCES "OauthClient"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OauthGrant" ADD CONSTRAINT "OauthGrant_adminUserId_fkey" FOREIGN KEY ("adminUserId") REFERENCES "AdminUser"("id") ON DELETE CASCADE ON UPDATE CASCADE;
