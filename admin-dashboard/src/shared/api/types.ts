
export interface Pagination { page: number; limit: number; total: number; totalPages: number; }
export interface Paginated<T> { data: T[]; pagination: Pagination; }
export type Role = "admin" | "owner" | "tenant";
export type UserStatus = "pending" | "approved" | "rejected";
export interface User {
  id: string; phone: string; firstName: string; lastName: string; fullName: string;
  avatarUrl: string | null; hasIdentityImage: boolean; dateOfBirth: string;
  role: Role; status: UserStatus; rejectionReason: string | null;
  language: string; theme: string; createdAt: string; updatedAt: string;
}
export interface UserSummary { id: string; firstName: string; lastName: string; fullName: string; avatarUrl: string | null; phone: string; role: Role; }
export interface Apartment {
  id: string; ownerId: string; title: string; description: string; governorate: string; city: string;
  address: string; currency: string; rooms: number; bathrooms: number; beds: number; maxGuests: number;
  areaSqm: number; amenities: string[]; images: string[]; houseRules: string | null;
  averageRating: number; reviewCount: number; isActive: boolean; pricePerNight: number;
  createdAt: string; owner?: UserSummary;
}
export type BookingStatus = "pending_owner" | "approved" | "rejected" | "modification_pending" | "cancelled" | "completed";
export interface Booking {
  id: string; tenantId: string; apartmentId: string; checkIn: string; checkOut: string;
  guests: number; status: BookingStatus; nights: number; pricePerNight: number; totalPrice: number;
  guestAddress: string; paymentMethod: string; paymentStatus: string; notes: string | null;
  cancellationReason: string | null; createdAt: string;
  apartment?: Apartment; tenant?: UserSummary;
}
export interface Review { id: string; bookingId: string; apartmentId: string; rating: number; comment: string | null; createdAt: string; tenant?: UserSummary; }
export interface AppNotification { id: string; type: string; title: string; body: string; relatedId: string | null; isRead: boolean; createdAt: string; }
export interface Stats { users: number; pendingUsers: number; owners: number; tenants: number; apartments: number; bookings: number; }
