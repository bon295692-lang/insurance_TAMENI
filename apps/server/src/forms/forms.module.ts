import { Module } from "@nestjs/common";
import { SessionModule } from "../session/session.module";
import { FormsController } from "./forms.controller";
import { FormsService } from "./forms.service";

@Module({
  imports: [SessionModule],
  controllers: [FormsController],
  providers: [FormsService]
})
export class FormsModule {}
