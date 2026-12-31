import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { AdminModule } from "./admin/admin.module";
import { CompatApiController } from "./compat/compat.controller";
import { env } from "./config/env";
import { FormsModule } from "./forms/forms.module";
import { HealthModule } from "./health/health.module";
import { IntegrationController } from "./integration/integration.controller";
import { ExternalApiService } from "./integration/external-api.service";
import { PrismaModule } from "./prisma/prisma.module";
import { QuoteModule } from "./quote/quote.module";
import { SessionModule } from "./session/session.module";

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      load: [() => env]
    }),
    PrismaModule,
    HealthModule,
    AdminModule,
    SessionModule,
    QuoteModule,
    FormsModule
  ],
  controllers: [CompatApiController, IntegrationController],
  providers: [ExternalApiService]
})
export class AppModule {}
