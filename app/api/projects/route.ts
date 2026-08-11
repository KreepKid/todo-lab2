import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const projects = await prisma.project.findMany({
    orderBy: { name: "asc" },
    include: { tasks: { where: { archived: false } } },
  });
  return NextResponse.json(projects);
}

export async function POST(req: NextRequest) {
  const { name, description } = await req.json();
  if (!name) return NextResponse.json({ error: "name is required" }, { status: 400 });
  const project = await prisma.project.create({ data: { name, description: description ?? null } });
  return NextResponse.json(project, { status: 201 });
}
