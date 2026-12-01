-- CreateEnum
CREATE TYPE "MidiaStatus" AS ENUM ('PRONTO', 'PROCESSANDO', 'ERRO');

-- AlterTable
ALTER TABLE "Categoria" ADD COLUMN     "arquivada" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "GrupoOpcao" ADD COLUMN     "arquivado" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "Opcao" ADD COLUMN     "arquivada" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "Prato" ADD COLUMN     "arquivado" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "midiaStatus" "MidiaStatus" NOT NULL DEFAULT 'PRONTO';
