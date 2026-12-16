/**
 * Domain errors raised by BookingsRepository when an atomic booking
 * operation cannot proceed. BookingsService maps them to HTTP
 * exceptions, keeping HTTP concerns out of the database layer.
 */

export class ApartmentNotFoundError extends Error {
  constructor() {
    super("Apartment not found");
    this.name = "ApartmentNotFoundError";
  }
}

export class BookingNotFoundError extends Error {
  constructor() {
    super("Booking not found");
    this.name = "BookingNotFoundError";
  }
}

export class GuestsExceedCapacityError extends Error {
  constructor(readonly maxGuests: number) {
    super(`Apartment capacity is ${maxGuests} guests`);
    this.name = "GuestsExceedCapacityError";
  }
}

export class BookingOverlapError extends Error {
  constructor() {
    super("Apartment is already booked for part of this period");
    this.name = "BookingOverlapError";
  }
}

export class NotBookingTenantError extends Error {
  constructor() {
    super("You can only modify your own booking");
    this.name = "NotBookingTenantError";
  }
}

export class NotBookingOwnerError extends Error {
  constructor() {
    super("Only the apartment owner can decide this modification");
    this.name = "NotBookingOwnerError";
  }
}

export class BookingNotModifiableError extends Error {
  constructor() {
    super("This booking cannot be modified in its current status");
    this.name = "BookingNotModifiableError";
  }
}

export class NoPendingModificationError extends Error {
  constructor() {
    super("Booking has no pending modification");
    this.name = "NoPendingModificationError";
  }
}
