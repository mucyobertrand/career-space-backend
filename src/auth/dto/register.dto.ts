/* eslint-disable @typescript-eslint/no-unsafe-call */
import {
  IsEmail,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';

/** POST /auth/register. Mirrors the client's own validation in sign-up.tsx. */
export class RegisterDto {
  @IsEmail({}, { message: 'email must be a valid email address' })
  email!: string;

  @IsString()
  @MinLength(3, { message: 'username must be at least 3 characters' })
  @MaxLength(30)
  @Matches(/^[a-zA-Z0-9_]+$/, {
    message: 'username may contain letters, numbers and underscores only',
  })
  username!: string;

  // The client enforces 6; the server asks for more. A minimum that only the
  // client checks is not a minimum at all.
  @IsString()
  @MinLength(6, { message: 'password must be at least 6 characters' })
  @MaxLength(200)
  password!: string;
}
