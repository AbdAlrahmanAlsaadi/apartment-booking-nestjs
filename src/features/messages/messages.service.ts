import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { normalizePagination, paginate } from "../../common/utils/pagination";
import {
  presentApartment,
  publicUserSummary,
} from "../../common/utils/presenters";
import { NotificationsService } from "../notifications/notifications.service";
import { SendMessageDto } from "./dto/message.dto";
import {
  MessageWithRelations,
  MessagesRepository,
} from "./messages.repository";

@Injectable()
export class MessagesService {
  constructor(
    private readonly messagesRepository: MessagesRepository,
    private readonly notificationsService: NotificationsService,
  ) {}

  async send(senderId: string, dto: SendMessageDto) {
    if (senderId === dto.receiverId) {
      throw new BadRequestException("You cannot message yourself");
    }
    const receiver = await this.messagesRepository.findApprovedReceiver(
      dto.receiverId,
    );
    if (!receiver) throw new NotFoundException("Receiver not found");
    if (dto.apartmentId) {
      const apartment = await this.messagesRepository.findApartmentById(
        dto.apartmentId,
      );
      if (!apartment) throw new NotFoundException("Apartment not found");
    }

    const message = await this.messagesRepository.createMessage({
      senderId,
      receiverId: dto.receiverId,
      apartmentId: dto.apartmentId ?? null,
      body: dto.body.trim(),
    });
    await this.notificationsService.create(
      dto.receiverId,
      "message_received",
      "رسالة جديدة",
      "وصلتك رسالة جديدة داخل التطبيق.",
      message.id,
    );
    return this.presentMessage(message);
  }

  async conversations(userId: string) {
    const messages = await this.messagesRepository.listRecentMessagesForUser(
      userId,
      500,
    );
    const conversations = new Map<string, unknown>();
    for (const message of messages) {
      const other =
        message.senderId === userId ? message.receiver : message.sender;
      if (!conversations.has(other.id)) {
        conversations.set(other.id, {
          user: publicUserSummary(other),
          lastMessage: this.presentMessage(message),
          unreadCount: messages.filter(
            (item) =>
              item.senderId === other.id &&
              item.receiverId === userId &&
              !item.isRead,
          ).length,
        });
      }
    }
    return [...conversations.values()];
  }

  async conversation(
    userId: string,
    otherUserId: string,
    page?: number,
    limit?: number,
  ) {
    const pagination = normalizePagination(page, limit);
    await this.messagesRepository.markConversationAsRead(userId, otherUserId);
    const { messages, total } = await this.messagesRepository.listConversation(
      userId,
      otherUserId,
      pagination,
    );
    return paginate(
      messages.map((message) => this.presentMessage(message)),
      total,
      pagination.page,
      pagination.limit,
    );
  }

  async unreadCount(userId: string) {
    return {
      unreadCount: await this.messagesRepository.countUnread(userId),
    };
  }

  private presentMessage(message: MessageWithRelations) {
    return {
      id: message.id,
      sender: publicUserSummary(message.sender),
      receiver: publicUserSummary(message.receiver),
      apartment: message.apartment ? presentApartment(message.apartment) : null,
      body: message.body,
      isRead: message.isRead,
      createdAt: message.createdAt,
    };
  }
}
