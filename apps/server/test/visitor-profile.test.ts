import { describe, expect, it } from "vitest";
import {
  cleanVisitorMetadata,
  countryNameForCode,
  parseUserAgent,
  visitorMetadataFromClientHeaders,
  visitorMetadataFromHeaders,
  visitorMetadataFromUserInfo
} from "../src/common/visitor-profile";
import { FormsService } from "../src/forms/forms.service";

describe("visitor profile metadata", () => {
  it("parses mobile Chrome and iPhone Safari user agents", () => {
    expect(
      parseUserAgent(
        "Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36"
      )
    ).toEqual({ browser: "Chrome", browserVersion: "120.0.0.0", os: "Android", device: "Mobile" });

    expect(
      parseUserAgent(
        "Mozilla/5.0 (iPhone; CPU iPhone OS 17_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.2 Mobile/15E148 Safari/604.1"
      )
    ).toEqual({ browser: "Safari", browserVersion: "17.2", os: "iOS", device: "Mobile" });

    expect(
      parseUserAgent(
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36 Edg/120.0.2210.91"
      )
    ).toEqual({ browser: "Edge", browserVersion: "120.0.2210.91", os: "Windows", device: "Desktop" });
  });

  it("builds country, city, browser and device metadata from proxy headers", () => {
    const metadata = visitorMetadataFromHeaders({
      "cf-ipcountry": "US",
      "cf-ipcity": "New%20York",
      "cf-region": "New%20York",
      "user-agent":
        "Mozilla/5.0 (iPhone; CPU iPhone OS 17_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.2 Mobile/15E148 Safari/604.1"
    });
    expect(metadata).toMatchObject({
      countryCode: "US",
      country: "United States",
      city: "New York",
      region: "New York",
      browser: "Safari",
      browserVersion: "17.2",
      os: "iOS",
      device: "Mobile"
    });
    expect(countryNameForCode("SA")).toBe("Saudi Arabia");
  });

  it("accepts percent-encoded client location headers as a fallback", () => {
    expect(
      visitorMetadataFromClientHeaders({
        "x-client-country-code": "US",
        "x-client-country": "United%20States",
        "x-client-city": "New%20York",
        "x-client-region": "New%20York"
      })
    ).toMatchObject({
      countryCode: "US",
      country: "United States",
      city: "New York",
      region: "New York"
    });
  });

  it("prefers client browserInfo and sanitizes values", () => {
    expect(
      cleanVisitorMetadata(
        visitorMetadataFromUserInfo(
          {
            country: "Saudi Arabia",
            countryCode: "sa",
            city: "الرياض",
            region: "الرياض",
            browserInfo: {
              browser: "Chrome",
              browserVersion: "121.0.0.0",
              os: "Android",
              device: "Mobile"
            }
          },
          { page: "/8r2t6y4u1i" }
        )
      )
    ).toMatchObject({
      countryCode: "SA",
      country: "Saudi Arabia",
      city: "الرياض",
      browser: "Chrome",
      browserVersion: "121.0.0.0",
      os: "Android",
      device: "Mobile",
      currentPage: "/8r2t6y4u1i",
      lastPage: "/8r2t6y4u1i"
    });
  });

  it("persists visitor metadata when a form submission creates the visitor", async () => {
    const upserts: unknown[] = [];
    const prisma = {
      visitor: {
        upsert: async (args: unknown) => {
          upserts.push(args);
          return { id: "visitor-1" };
        }
      },
      formSubmission: {
        findUnique: async () => null,
        create: async ({ data }: { data: Record<string, unknown> }) => ({
          id: "form-1",
          ...data,
          createdAt: new Date(),
          submittedAt: null
        })
      }
    };
    const service = new FormsService(prisma as never);
    await service.create({ formType: "payment", formData: { amount: 1 } }, "visitor-1", {
      countryCode: "SA",
      country: "Saudi Arabia",
      city: "الرياض",
      browser: "Chrome",
      browserVersion: "120.0.0.0",
      os: "Android",
      device: "Mobile"
    });
    expect(upserts).toHaveLength(1);
    expect(upserts[0]).toMatchObject({
      where: { id: "visitor-1" },
      create: {
        id: "visitor-1",
        countryCode: "SA",
        country: "Saudi Arabia",
        city: "الرياض",
        browser: "Chrome",
        os: "Android",
        device: "Mobile"
      },
      update: {
        countryCode: "SA",
        browser: "Chrome",
        device: "Mobile"
      }
    });
  });
});
