import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
  UseGuards,
} from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import {
  AuthenticatedUser,
  CurrentUser,
} from "../../common/decorators/auth.decorators";
import { JwtAuthGuard } from "../../common/guards/jwt-auth.guard";
import { SendMessageDto } from "./dto/message.dto";
import { MessagesService } from "./messages.service";

@ApiTags("Messages")
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller("messages")
export class MessagesController {
  constructor(private readonly messagesService: MessagesService) {}

  @Post()
  send(@CurrentUser() user: AuthenticatedUser, @Body() dto: SendMessageDto) {
    return this.messagesService.send(user.id, dto);
  }

  @Get("conversations")
  conversations(@CurrentUser() user: AuthenticatedUser) {
    return this.messagesService.conversations(user.id);
  }

  @Get("unread-count")
  unreadCount(@CurrentUser() user: AuthenticatedUser) {
    return this.messagesService.unreadCount(user.id);
  }

  @Get("conversation/:userId")
  conversation(
    @CurrentUser() user: AuthenticatedUser,
    @Param("userId") userId: string,
    @Query("page") page?: string,
    @Query("limit") limit?: string,
  ) {
    return this.messagesService.conversation(
      user.id,
      userId,
      Number(page || 1),
      Number(limit || 50),
    );
  }
}
