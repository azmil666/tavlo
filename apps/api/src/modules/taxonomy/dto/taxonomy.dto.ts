import { Transform } from 'class-transformer';
import {
  IsArray,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
  ValidateIf,
} from 'class-validator';

const trimString = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim() : value;

export class CreateTagDto {
  @Transform(trimString)
  @IsString()
  @MinLength(1, { message: 'Tag name cannot be empty' })
  @MaxLength(64)
  name!: string;
}

export class ReplacePageTagsDto {
  @IsArray()
  @IsUUID(undefined, { each: true })
  tagIds!: string[];
}

export class CreateCollectionDto {
  @Transform(trimString)
  @IsString()
  @MinLength(1, { message: 'Collection name cannot be empty' })
  @MaxLength(120)
  name!: string;

  @IsOptional()
  @ValidateIf((o: CreateCollectionDto) => o.description !== null && o.description !== undefined)
  @Transform(trimString)
  @IsString()
  @MaxLength(2000)
  description?: string | null;
}

export class UpdateCollectionDto {
  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MinLength(1, { message: 'Collection name cannot be empty' })
  @MaxLength(120)
  name?: string;

  @IsOptional()
  @ValidateIf((o: UpdateCollectionDto) => o.description !== null && o.description !== undefined)
  @Transform(trimString)
  @IsString()
  @MaxLength(2000)
  description?: string | null;
}

export class AddCollectionPageDto {
  @IsUUID()
  pageId!: string;
}
