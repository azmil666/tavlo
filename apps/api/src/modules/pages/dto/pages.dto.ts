import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsInt,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  Min,
  MinLength,
  ValidateIf,
} from 'class-validator';

const toOptionalBoolean = ({ value }: { value: unknown }): unknown => {
  if (value === 'true' || value === true) return true;
  if (value === 'false' || value === false) return false;
  return value;
};

const trimString = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim() : value;

export class GetPageTreeQueryDto {
  @IsOptional()
  @Transform(toOptionalBoolean)
  @IsBoolean()
  includeArchived?: boolean;
}

export class GetPageQueryDto {
  @IsOptional()
  @Transform(toOptionalBoolean)
  @IsBoolean()
  includeDeleted?: boolean;
}

export class CreatePageDto {
  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MinLength(1, { message: 'Title cannot be empty' })
  @MaxLength(300)
  title?: string;

  @IsOptional()
  @ValidateIf((o: CreatePageDto) => o.parentPageId !== null && o.parentPageId !== undefined)
  @IsUUID()
  parentPageId?: string | null;

  @IsOptional()
  @IsObject()
  contentJson?: Record<string, unknown>;
}

export class UpdatePageDto {
  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MinLength(1, { message: 'Title cannot be empty' })
  @MaxLength(300)
  title?: string;

  @IsOptional()
  @IsObject()
  contentJson?: Record<string, unknown>;

  @IsOptional()
  @IsBoolean()
  isArchived?: boolean;

  @IsInt()
  @Min(1)
  expectedVersion!: number;
}

export class MovePageDto {
  @ValidateIf((o: MovePageDto) => o.parentPageId !== null)
  @IsUUID()
  parentPageId!: string | null;

  @IsInt()
  @Min(0)
  sortOrder!: number;
}
