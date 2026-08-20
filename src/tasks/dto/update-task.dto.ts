import { IsBoolean, IsOptional } from 'class-validator';

export class UpdateTaskDto {
  /** Set false when the user opens a task. */
  @IsOptional()
  @IsBoolean()
  unread?: boolean;
}
