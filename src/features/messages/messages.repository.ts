import { Injectable } from "@nestjs/common";
import { Prisma, UserStatus } from "@prisma/client";
import { PrismaService } from "../../database/prisma.service";

const messageInclude = {
  sender: true,
  receiver: true,
  apartment: { include: { owner: true } },
} satisfies Prisma.MessageInclude;

export type MessageWithRelations = Prisma.MessageGetPayload<{
  include: typeof messageInclude;
}>;

/** Database access for in-app messages. */
@Injectable()
export class MessagesRepository {
  constructor(private readonly prisma: PrismaService) {}

  findApprovedReceiver(receiverId: string) {
    return this.prisma.user.findFirst({
      where: { id: receiverId, status: UserStatus.approved, deletedAt: null },
      select: { id: true },
    });
  }

  findApartmentById(apartmentId: string) {
    return this.prisma.apartment.findUnique({
      where: { id: apartmentId },
      select: { id: true },
    });
  }

  createMessage(data: {
    senderId: string;
    receiverId: string;
    apartmentId: string | null;
    body: string;
  }) {
    return this.prisma.message.create({ data, include: messageInclude });
  }

  /** Most recent messages for a user, newest first (conversation list). */
  listRecentMessagesForUser(userId: string, take: number) {
    return this.prisma.message.findMany({
      where: { OR: [{ senderId: userId }, { receiverId: userId }] },
      include: messageInclude,
      orderBy: { createdAt: "desc" },
      take,
    });
  }

  markConversationAsRead(userId: string, otherUserId: string) {
    return this.prisma.message.updateMany({
      where: { senderId: otherUserId, receiverId: userId, isRead: false },
      data: { isRead: true },
    });
  }

  async listConversation(
    userId: string,
    otherUserId: string,
    pagination: { page: number; limit: number },
  ) {
    const where: Prisma.MessageWhereInput = {
      OR: [
        { senderId: userId, receiverId: otherUserId },
        { senderId: otherUserId, receiverId: userId },
      ],
    };
    const [messages, total] = await this.prisma.$transaction([
      this.prisma.message.findMany({
        where,
        include: messageInclude,
        orderBy: { createdAt: "asc" },
        skip: (pagination.page - 1) * pagination.limit,
        take: pagination.limit,
      }),
      this.prisma.message.count({ where }),
    ]);
    return { messages, total };
  }

  countUnread(userId: string) {
    return this.prisma.message.count({
      where: { receiverId: userId, isRead: false },
    });
  }
}
