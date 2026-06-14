import { ValidationOptions } from 'class-validator';
import { i18nValidationMessage } from 'nestjs-i18n';

/**
 * Reusable class-validator message options wired to the `validation.*`
 * translation keys. Spread the relevant entry into a validation decorator so the
 * resulting message is rendered in the request's language by ErrorMiddleware,
 * e.g. `@IsString(Vm.isString)`, `@MaxLength(150, Vm.maxLength)`.
 */
const msg = (key: string): ValidationOptions => ({
  message: i18nValidationMessage(`validation.${key}`),
});

export const Vm = {
  notEmpty: msg('NOT_EMPTY'),
  isString: msg('IS_STRING'),
  isEmail: msg('IS_EMAIL'),
  isInt: msg('IS_INT'),
  isNumber: msg('IS_NUMBER'),
  isUUID: msg('IS_UUID'),
  isEnum: msg('IS_ENUM'),
  isDate: msg('IS_DATE'),
  isBoolean: msg('IS_BOOLEAN'),
  isArray: msg('IS_ARRAY'),
  min: msg('MIN'),
  max: msg('MAX'),
  minLength: msg('MIN_LENGTH'),
  maxLength: msg('MAX_LENGTH'),
  arrayMaxSize: msg('ARRAY_MAX_SIZE'),
  arrayMinSize: msg('ARRAY_MIN_SIZE'),
  arrayUnique: msg('ARRAY_UNIQUE'),
  timeFormat: msg('TIME_FORMAT'),
  matches: msg('MATCHES'),
  /** Email validator applied to each array element. */
  isEmailEach: { each: true, ...msg('IS_EMAIL') } as ValidationOptions,
  /** Enum validator applied to each array element. */
  isEnumEach: { each: true, ...msg('IS_ENUM') } as ValidationOptions,
};
