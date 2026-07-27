import { IsString, MaxLength, MinLength } from "class-validator";

/** إضافة حساب ترحيل مخصّص تحت عنوان قائم (الكود يُولَّد آليًّا). */
export class CreateAccountDto {
  @IsString() parentId!: string;
  @IsString() @MinLength(2) @MaxLength(120) name!: string;
}

/** إعادة تسمية حساب. */
export class RenameAccountDto {
  @IsString() @MinLength(2) @MaxLength(120) name!: string;
}
