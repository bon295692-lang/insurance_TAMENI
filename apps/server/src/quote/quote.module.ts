import { Module } from "@nestjs/common";
import { SessionModule } from "../session/session.module";
import { QuoteController } from "./quote.controller";

@Module({
  imports: [SessionModule],
  controllers: [QuoteController]
})
export class QuoteModule {}
