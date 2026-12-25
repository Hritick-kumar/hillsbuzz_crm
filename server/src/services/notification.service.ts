import { Types } from 'mongoose';
import { Notification, INotification } from '../models/Notification';
import { User } from '../models/User';
import { Role } from '../models/Role';
import { emitToUser } from './socket.service';

export interface CreateNotificationInput {
  recipient: string | Types.ObjectId;
  title: string;
  message: string;
  type?: INotification['type'];
  category?: INotification['category'];
  link?: string;
}

export const createNotification = async (input: CreateNotificationInput): Promise<INotification> => {
  const notification = await Notification.create({
    recipient: input.recipient,
    title: input.title,
    message: input.message,
    type: input.type || 'info',
    category: input.category || 'system',
    link: input.link,
  });

  emitToUser(String(input.recipient), 'notification:new', notification);
  return notification;
};

export const notifyRoleUsers = async (
  roleSlugs: string[],
  payload: Omit<CreateNotificationInput, 'recipient'>
): Promise<void> => {
  const roles = await Role.find({ slug: { $in: roleSlugs } }).select('_id');
  if (!roles.length) return;
  const users = await User.find({
    role: { $in: roles.map((r) => r._id) },
    isActive: true,
    isDeleted: false,
  }).select('_id');

  await Promise.all(
    users.map((u) =>
      createNotification({
        recipient: u._id as Types.ObjectId,
        ...payload,
      })
    )
  );
};
