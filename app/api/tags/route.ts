import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const tags = await prisma.tag.findMany({ orderBy: { name: "asc" } });
  return NextResponse.json(tags);
}

export async function POST(req: NextRequest) {
  const { name, color } = await req.json();
  if (!name) return NextResponse.json({ error: "name is required" }, { status: 400 });
  const tag = await prisma.tag.create({ data: { name, color: color ?? "#6B7280" } });
  return NextResponse.json(tag, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  const { id, name, color } = await req.json();
  if (!id) return NextResponse.json({ error: "id is required" }, { status: 400 });
  const tag = await prisma.tag.update({ where: { id }, data: { ...(name ? { name } : {}), ...(color ? { color } : {}) } });
  return NextResponse.json(tag);
}

export async function DELETE(req: NextRequest) {
  const { id } = await req.json();
  if (!id) return NextResponse.json({ error: "id is required" }, { status: 400 });
  await prisma.$transaction([
    prisma.taskTag.deleteMany({ where: { tagId: id } }),
    prisma.tag.delete({ where: { id } }),
  ]);
  return NextResponse.json({ deleted: true });
}
