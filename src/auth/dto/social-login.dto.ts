import { IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';
import { SocialProvider } from '../../common/enums';

/** POST /auth/social — Google and Apple. */
export class SocialLoginDto {
  @IsEnum(SocialProvider)
  provider!: SocialProvider;

  /**
   * The provider's ID token (a JWT), NOT an access token. The server verifies
   * its signature and audience — see SocialVerifierService.
   */
  @IsString()
  @MaxLength(8000)
  idToken!: string;

  /**
   * Raw nonce the client generated for this sign-in. Required for Apple in
   * practice: it binds the token to this specific request and stops a token
   * captured elsewhere being replayed.
   */
  @IsOptional()
  @IsString()
  @MaxLength(200)
  nonce?: string;

  /**
   * Apple returns the user's full name ONLY on first authorisation, alongside
   * the token rather than inside it. If the client does not forward it here on
   * that first call, the name is gone for good.
   */
  @IsOptional()
  @IsString()
  @MaxLength(120)
  name?: string;
}
