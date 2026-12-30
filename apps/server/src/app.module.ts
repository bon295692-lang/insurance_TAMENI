import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { AdminModule } from "./admin/admin.module";
import { env } from "./config/env";
import { FormsModule } from "./forms/forms.module";
import { HealthModule } from "./health/health.module";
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
  ]
})
export class AppModule {}
