import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import type { UserRole } from "@prisma/client";
import { Request } from "express";
import { UsersRepository } from "../../features/users/users.repository";
import { AuthenticatedUser } from "../decorators/auth.decorators";

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly jwtService: JwtService,
    private readonly usersRepository: UsersRepository,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context
      .switchToHttp()
      .getRequest<Request & { user?: AuthenticatedUser }>();
    const [type, token] = request.headers.authorization?.split(" ") ?? [];
    if (type !== "Bearer" || !token) {
      throw new UnauthorizedException("Missing bearer token");
    }

    let payload: {
      sub: string;
      tokenVersion: number;
      type: string;
      role: UserRole;
    };
    try {
      payload = await this.jwtService.verifyAsync(token);
    } catch {
      throw new UnauthorizedException("Invalid or expired token");
    }
    if (payload.type !== "access") {
      throw new UnauthorizedException("Access token required");
    }

    const user = await this.usersRepository.findUserById(payload.sub);
    if (!user || user.deletedAt) {
      throw new UnauthorizedException("User no longer exists");
    }
    if (user.status !== "approved") {
      throw new ForbiddenException("Account is not approved by the admin yet");
    }
    if (user.tokenVersion !== payload.tokenVersion) {
      throw new UnauthorizedException("Session has been logged out");
    }

    request.user = {
      id: user.id,
      phone: user.phone,
      role: user.role,
      firstName: user.firstName,
      lastName: user.lastName,
      language: user.language,
      theme: user.theme,
    };
    return true;
  }
}
