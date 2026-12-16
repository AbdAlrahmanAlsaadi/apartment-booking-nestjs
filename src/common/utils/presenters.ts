import type { Apartment, Booking, User } from "@prisma/client";
import { formatDateOnly } from "./date-utils";

export function sanitizeUser(user: User) {
  return {
    id: user.id,
    phone: user.phone,
    firstName: user.firstName,
    lastName: user.lastName,
    fullName: `${user.firstName} ${user.lastName}`,
    avatarUrl: user.avatarUrl,
    hasIdentityImage: Boolean(user.identityImagePath),
    dateOfBirth: formatDateOnly(user.dateOfBirth),
    role: user.role,
    status: user.status,
    rejectionReason: user.rejectionReason,
    language: user.language,
    theme: user.theme,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

export function publicUserSummary(user?: User | null) {
  if (!user) return undefined;
  return {
    id: user.id,
    firstName: user.firstName,
    lastName: user.lastName,
    fullName: `${user.firstName} ${user.lastName}`,
    avatarUrl: user.avatarUrl,
    phone: user.phone,
    role: user.role,
  };
}

export function presentApartment(
  apartment: Apartment & { owner?: User | null },
) {
  const { owner, pricePerNight, ...rest } = apartment;
  return {
    ...rest,
    pricePerNight: Number(pricePerNight),
    owner: publicUserSummary(owner),
  };
}

export function presentBooking(
  booking: Booking & {
    apartment?: (Apartment & { owner?: User | null }) | null;
    tenant?: User | null;
  },
) {
  const { apartment, tenant, pricePerNight, totalPrice, ...rest } = booking;
  return {
    ...rest,
    checkIn: formatDateOnly(booking.checkIn),
    checkOut: formatDateOnly(booking.checkOut),
    requestedCheckIn: booking.requestedCheckIn
      ? formatDateOnly(booking.requestedCheckIn)
      : null,
    requestedCheckOut: booking.requestedCheckOut
      ? formatDateOnly(booking.requestedCheckOut)
      : null,
    pricePerNight: Number(pricePerNight),
    totalPrice: Number(totalPrice),
    apartment: apartment ? presentApartment(apartment) : undefined,
    tenant: publicUserSummary(tenant),
  };
}
