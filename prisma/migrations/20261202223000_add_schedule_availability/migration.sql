CREATE TYPE "ScheduleBlockType" AS ENUM ('BREAK', 'TIME_OFF', 'HOLIDAY', 'SPECIAL_CLOSURE', 'OTHER');

CREATE TABLE "ShopBusinessHour" (
  "id" TEXT NOT NULL,
  "shopId" TEXT NOT NULL,
  "weekday" INTEGER NOT NULL,
  "startMinute" INTEGER NOT NULL,
  "endMinute" INTEGER NOT NULL,
  "isClosed" BOOLEAN NOT NULL DEFAULT false,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "ShopBusinessHour_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ProfessionalBusinessHour" (
  "id" TEXT NOT NULL,
  "professionalId" TEXT NOT NULL,
  "weekday" INTEGER NOT NULL,
  "startMinute" INTEGER NOT NULL,
  "endMinute" INTEGER NOT NULL,
  "isDayOff" BOOLEAN NOT NULL DEFAULT false,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "ProfessionalBusinessHour_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ShopBreak" (
  "id" TEXT NOT NULL,
  "shopId" TEXT NOT NULL,
  "weekday" INTEGER NOT NULL,
  "startMinute" INTEGER NOT NULL,
  "endMinute" INTEGER NOT NULL,
  "title" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ShopBreak_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ProfessionalBreak" (
  "id" TEXT NOT NULL,
  "professionalId" TEXT NOT NULL,
  "weekday" INTEGER NOT NULL,
  "startMinute" INTEGER NOT NULL,
  "endMinute" INTEGER NOT NULL,
  "title" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ProfessionalBreak_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ScheduleBlock" (
  "id" TEXT NOT NULL,
  "shopId" TEXT NOT NULL,
  "professionalId" TEXT,
  "startsAt" TIMESTAMP(3) NOT NULL,
  "endsAt" TIMESTAMP(3) NOT NULL,
  "type" "ScheduleBlockType" NOT NULL,
  "title" TEXT,
  "description" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "ScheduleBlock_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "ShopBusinessHour_shopId_weekday_idx" ON "ShopBusinessHour"("shopId", "weekday");
CREATE INDEX "ProfessionalBusinessHour_professionalId_weekday_idx" ON "ProfessionalBusinessHour"("professionalId", "weekday");
CREATE INDEX "ShopBreak_shopId_weekday_idx" ON "ShopBreak"("shopId", "weekday");
CREATE INDEX "ProfessionalBreak_professionalId_weekday_idx" ON "ProfessionalBreak"("professionalId", "weekday");
CREATE INDEX "ScheduleBlock_shopId_startsAt_endsAt_idx" ON "ScheduleBlock"("shopId", "startsAt", "endsAt");
CREATE INDEX "ScheduleBlock_professionalId_startsAt_endsAt_idx" ON "ScheduleBlock"("professionalId", "startsAt", "endsAt");

ALTER TABLE "ShopBusinessHour" ADD CONSTRAINT "ShopBusinessHour_shopId_fkey"
FOREIGN KEY ("shopId") REFERENCES "BarberShop"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ProfessionalBusinessHour" ADD CONSTRAINT "ProfessionalBusinessHour_professionalId_fkey"
FOREIGN KEY ("professionalId") REFERENCES "Professional"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ShopBreak" ADD CONSTRAINT "ShopBreak_shopId_fkey"
FOREIGN KEY ("shopId") REFERENCES "BarberShop"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ProfessionalBreak" ADD CONSTRAINT "ProfessionalBreak_professionalId_fkey"
FOREIGN KEY ("professionalId") REFERENCES "Professional"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ScheduleBlock" ADD CONSTRAINT "ScheduleBlock_shopId_fkey"
FOREIGN KEY ("shopId") REFERENCES "BarberShop"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ScheduleBlock" ADD CONSTRAINT "ScheduleBlock_professionalId_fkey"
FOREIGN KEY ("professionalId") REFERENCES "Professional"("id") ON DELETE CASCADE ON UPDATE CASCADE;
