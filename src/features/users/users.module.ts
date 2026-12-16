import { Global, Module } from "@nestjs/common";
import { UsersController } from "./users.controller";
import { UsersRepository } from "./users.repository";
import { UsersService } from "./users.service";

// Global because the app-wide JwtAuthGuard loads the account behind
// every access token through UsersRepository, whichever feature's
// controller the request hits. The repository is the only export
// other features may use; profile logic stays behind UsersService.
@Global()
@Module({
  controllers: [UsersController],
  providers: [UsersService, UsersRepository],
  exports: [UsersService, UsersRepository],
})
export class UsersModule {}
