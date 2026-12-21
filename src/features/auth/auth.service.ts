import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import type { User } from "@prisma/client";
import * as bcrypt from "bcryptjs";
import { parseDateOnly } from "../../common/utils/date-utils";
import { sanitizeUser } from "../../common/utils/presenters";
import { loadAppConfig } from "../../config/env";
import { NotificationsService } from "../notifications/notifications.service";
import { AuthRepository } from "./auth.repository";
import { LoginDto } from "./dto/login.dto";
import { LoginAttemptLimiter } from "./login-attempt-limiter";
import { RegisterDto } from "./dto/register.dto";

@Injectable()
export class AuthService {
  private readonly loginAttempts = new LoginAttemptLimiter();
  constructor(
    private readonly authRepository: AuthRepository,
    private readonly jwtService: JwtService,
    private readonly notificationsService: NotificationsService,
  ) {}

  async register(
    dto: RegisterDto,
    files: {
      avatar?: Express.Multer.File[];
      identityImage?: Express.Multer.File[];
    },
  ) {
    const avatar = files?.avatar?.[0];
    const identityImage = files?.identityImage?.[0];
    if (!avatar)
      throw new BadRequestException("Personal photo (avatar) is required");
    if (!identityImage)
      throw new BadRequestException(
        "Identity photo (identityImage) is required",
      );
    if (this.calculateAge(dto.dateOfBirth) < 18) {
      throw new BadRequestException("User must be at least 18 years old");
    }

    const existing = await this.authRepository.findAccountByPhone(dto.phone);
    if (existing && !existing.deletedAt) {
      throw new ConflictException("Phone number is already registered");
    }

    const user = await this.authRepository.createPendingAccount({
      phone: dto.phone,
      passwordHash: await bcrypt.hash(dto.password, 12),
      firstName: dto.firstName.trim(),
      lastName: dto.lastName.trim(),
      avatarUrl: `/uploads/avatars/${avatar.filename}`,
      identityImagePath: identityImage.path,
      dateOfBirth: parseDateOnly(dto.dateOfBirth, "dateOfBirth"),
      role: dto.role,
      language: dto.language || "ar",
      theme: dto.theme || "light",
    });

    await this.notificationsService.create(
      user.id,
      "registration_pending",
      "تم استلام طلب التسجيل",
      "طلبك بانتظار مراجعة مدير النظام.",
      user.id,
    );

    const admins = await this.authRepository.findApprovedAdmins();
    const roleLabel = user.role === "owner" ? "مالك شقة" : "مستأجر";
    for (const admin of admins) {
      await this.notificationsService.create(
        admin.id,
        "registration_request",
        "طلب تسجيل جديد",
        `سجّل ${user.firstName} ${user.lastName} (${user.phone}) حساب ${roleLabel} جديداً بانتظار الموافقة.`,
        user.id,
      );
    }

    return {
      message:
        "Registration received. Admin approval is required before login.",
      user: sanitizeUser(user),
    };
  }

  async login(dto: LoginDto, ipAddress = "unknown") {
    const attemptKey = `${dto.phone.trim()}|${ipAddress}`;
    const retryAfterMs = this.loginAttempts.retryAfterMs(attemptKey);
    if (retryAfterMs > 0) {
      const retryAfterMinutes = Math.ceil(retryAfterMs / 60000);
      throw new HttpException(
        `Too many failed login attempts. Try again in ${retryAfterMinutes} minute(s).`,
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
    const user = await this.authRepository.findAccountByPhone(dto.phone);
    if (
      !user ||
      user.deletedAt ||
      !(await bcrypt.compare(dto.password, user.passwordHash))
    ) {
      this.loginAttempts.recordFailure(attemptKey);
      throw new UnauthorizedException("Invalid phone number or password");
    }
    this.loginAttempts.recordSuccess(attemptKey);
    if (user.status === "pending") {
      throw new ForbiddenException(
        "Your registration is waiting for admin approval",
      );
    }
    if (user.status === "rejected") {
      throw new ForbiddenException(
        user.rejectionReason || "Your registration was rejected",
      );
    }
    const tokens = await this.issueTokens(user);
    return { ...tokens, user: sanitizeUser(user) };
  }

  async refresh(refreshToken: string) {
    let payload: { sub: string; tokenVersion: number; type: string };
    try {
      payload = await this.jwtService.verifyAsync(refreshToken);
    } catch {
      throw new UnauthorizedException("Invalid or expired refresh token");
    }
    if (payload.type !== "refresh")
      throw new UnauthorizedException("Refresh token required");

    const user = await this.authRepository.findAccountById(payload.sub);
    if (
      !user ||
      user.deletedAt ||
      user.status !== "approved" ||
      user.tokenVersion !== payload.tokenVersion ||
      !user.refreshTokenHash ||
      !(await bcrypt.compare(refreshToken, user.refreshTokenHash))
    ) {
      throw new UnauthorizedException("Refresh token is no longer valid");
    }

    const tokens = await this.issueTokens(user);
    return { ...tokens, user: sanitizeUser(user) };
  }

  async logout(userId: string) {
    await this.authRepository.revokeSessions(userId);
    return { message: "Logged out successfully" };
  }

  async me(userId: string) {
    const user = await this.authRepository.findAccountById(userId);
    if (!user || user.deletedAt)
      throw new UnauthorizedException("User not found");
    return sanitizeUser(user);
  }

  private async issueTokens(user: User) {
    const config = loadAppConfig();
    const basePayload = {
      sub: user.id,
      phone: user.phone,
      role: user.role,
      tokenVersion: user.tokenVersion,
    };
    const accessToken = await this.jwtService.signAsync(
      { ...basePayload, type: "access" },
      { expiresIn: config.jwtAccessExpiresIn as never },
    );
    const refreshToken = await this.jwtService.signAsync(
      { ...basePayload, type: "refresh" },
      { expiresIn: config.jwtRefreshExpiresIn as never },
    );
    await this.authRepository.saveRefreshTokenHash(
      user.id,
      await bcrypt.hash(refreshToken, 12),
    );
    return { accessToken, refreshToken, tokenType: "Bearer" };
  }

  private calculateAge(dateOfBirth: string): number {
    const birth = parseDateOnly(dateOfBirth, "dateOfBirth");
    const now = new Date();
    let age = now.getUTCFullYear() - birth.getUTCFullYear();
    const monthDiff = now.getUTCMonth() - birth.getUTCMonth();
    if (
      monthDiff < 0 ||
      (monthDiff === 0 && now.getUTCDate() < birth.getUTCDate())
    )
      age -= 1;
    return age;
  }
}
