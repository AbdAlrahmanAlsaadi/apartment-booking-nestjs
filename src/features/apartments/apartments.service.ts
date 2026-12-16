import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { parseDateOnly } from "../../common/utils/date-utils";
import { normalizePagination, paginate } from "../../common/utils/pagination";
import { presentApartment } from "../../common/utils/presenters";
import { ApartmentsRepository } from "./apartments.repository";
import { ApartmentFilterDto } from "./dto/apartment-filter.dto";
import { CreateApartmentDto, UpdateApartmentDto } from "./dto/apartment.dto";

@Injectable()
export class ApartmentsService {
  constructor(private readonly apartmentsRepository: ApartmentsRepository) {}

  async create(ownerId: string, dto: CreateApartmentDto) {
    const apartment = await this.apartmentsRepository.createApartment({
      ownerId,
      title: dto.title,
      description: dto.description,
      governorate: dto.governorate,
      city: dto.city,
      address: dto.address,
      latitude: dto.latitude ?? null,
      longitude: dto.longitude ?? null,
      pricePerNight: dto.pricePerNight,
      currency: dto.currency || "SYP",
      rooms: dto.rooms,
      bathrooms: dto.bathrooms,
      beds: dto.beds,
      maxGuests: dto.maxGuests,
      areaSqm: dto.areaSqm,
      amenities: dto.amenities || [],
      images: dto.images || [],
      houseRules: dto.houseRules ?? null,
      isActive: dto.isActive ?? true,
    });
    return presentApartment(apartment);
  }

  async list(filters: ApartmentFilterDto) {
    const pagination = normalizePagination(filters.page, filters.limit);
    const availability = this.parseAvailability(filters);
    const { apartments, total } =
      await this.apartmentsRepository.searchApartments(
        filters,
        availability,
        pagination,
      );
    return paginate(
      apartments.map(presentApartment),
      total,
      pagination.page,
      pagination.limit,
    );
  }

  async listMine(ownerId: string) {
    const apartments =
      await this.apartmentsRepository.listApartmentsByOwner(ownerId);
    return apartments.map(presentApartment);
  }

  async findOne(id: string) {
    const apartment =
      await this.apartmentsRepository.findActiveApartmentById(id);
    if (!apartment) throw new NotFoundException("Apartment not found");
    return presentApartment(apartment);
  }

  async update(ownerId: string, id: string, dto: UpdateApartmentDto) {
    await this.getOwnedOrFail(ownerId, id);
    const apartment = await this.apartmentsRepository.updateApartment(id, dto);
    return presentApartment(apartment);
  }

  async remove(ownerId: string, id: string) {
    await this.getOwnedOrFail(ownerId, id);
    await this.apartmentsRepository.deactivateApartment(id);
    return { message: "Apartment removed from public listing" };
  }

  async addImages(ownerId: string, id: string, files: Express.Multer.File[]) {
    if (!files?.length)
      throw new BadRequestException("At least one image is required");
    const existing = await this.getOwnedOrFail(ownerId, id);
    const apartment = await this.apartmentsRepository.updateApartment(id, {
      images: [
        ...existing.images,
        ...files.map((file) => `/uploads/apartments/${file.filename}`),
      ],
    });
    return presentApartment(apartment);
  }

  private parseAvailability(
    filters: ApartmentFilterDto,
  ): { checkIn: Date; checkOut: Date } | null {
    if (!filters.checkIn && !filters.checkOut) return null;
    if (!filters.checkIn || !filters.checkOut) {
      throw new BadRequestException(
        "checkIn and checkOut must be provided together",
      );
    }
    const checkIn = parseDateOnly(filters.checkIn, "checkIn");
    const checkOut = parseDateOnly(filters.checkOut, "checkOut");
    if (checkOut <= checkIn)
      throw new BadRequestException("checkOut must be after checkIn");
    return { checkIn, checkOut };
  }

  private async getOwnedOrFail(ownerId: string, id: string) {
    const apartment = await this.apartmentsRepository.findApartmentById(id);
    if (!apartment) throw new NotFoundException("Apartment not found");
    if (apartment.ownerId !== ownerId) {
      throw new ForbiddenException("You can only manage your own apartments");
    }
    return apartment;
  }
}
