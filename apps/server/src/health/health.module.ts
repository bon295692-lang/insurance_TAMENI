import { Module } from "@nestjs/common";
import { HealthController, PublicSettingsController } from "./health.controller";

@Module({
  controllers: [HealthController, PublicSettingsController]
})
export class HealthModule {}
