import { Module } from "@nestjs/common";
import { AdminAuthGuard, AdminCsrfGuard } from "./admin.auth.guard";
import { AdminCompatController } from "./admin.compat.controller";
import { AdminController } from "./admin.controller";
import { AdminLoginThrottle } from "./admin-login-throttle";
import { AdminService } from "./admin.service";

@Module({
  controllers: [AdminController, AdminCompatController],
  providers: [AdminService, AdminLoginThrottle, AdminAuthGuard, AdminCsrfGuard],
  exports: [AdminService]
})
export class AdminModule {}
