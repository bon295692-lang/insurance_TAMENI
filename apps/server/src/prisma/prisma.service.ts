import { Injectable, OnModuleDestroy, OnModuleInit } from "@nestjs/common";
import { PrismaClient } from "@prisma/client";
import { env } from "../config/env";

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  constructor() {
    super({
      log: env.NODE_ENV === "development" ? ["warn", "error"] : ["error"]
    });
  }

  async onModuleInit(): Promise<void> {
    try {
      await this.$connect();
    } catch (error) {
      if (env.NODE_ENV === "production") {
        throw error;
      }
      // The HTTP foundation must remain runnable while local infrastructure is starting.
      console.warn("[prisma] database is not available yet; queries will fail until it is reachable");
    }
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
  }
}
