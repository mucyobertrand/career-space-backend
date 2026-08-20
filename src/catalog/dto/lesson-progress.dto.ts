import { IsBoolean } from 'class-validator';

export class LessonProgressDto {
  @IsBoolean()
  done!: boolean;
}
