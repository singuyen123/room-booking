import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsString, MaxLength } from 'class-validator';
import { Vm } from '../utils/i18n-validation';

export class LoginDto {
  @ApiProperty({ example: 'admin@acme.com' })
  @IsEmail({}, Vm.isEmail)
  @MaxLength(180, Vm.maxLength)
  email: string;

  @ApiProperty({ example: 'Password123', writeOnly: true })
  @IsString(Vm.isString)
  @MaxLength(72, Vm.maxLength)
  password: string;
}
