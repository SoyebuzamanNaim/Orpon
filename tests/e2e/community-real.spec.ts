import { expect, test, type Page } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { future, jsonRequest, localDateTime, localIntegrationEnabled, localPersonas } from "./support/local-accounts";

test.use({ trace: "off", screenshot: "off", video: "off" });
test.describe("real disposable partnership, campaigns and coordination", () => {
  test.skip(!localIntegrationEnabled, "Requires the explicitly authorized disposable local runner.");
  test("independent organizations consent, exchange messages and confirm two campaign contributions", async ({ browser }) => {
    test.setTimeout(180_000);
    const persona = await localPersonas(browser);
    const business = await persona("businessB"), community = await persona("community"), individual = await persona("donor");
    const marker = randomUUID().slice(0,8);
    try {
      const purpose = `Synthetic shared books ${marker}`;
      const previousAgreements = await jsonRequest(business.page, "/partnerships?limit=100");
      for (const previous of previousAgreements.filter((record:{recipientOrgId:string;requesterOrgId:string;state:string}) => record.requesterOrgId === business.organizationId && record.recipientOrgId === community.organizationId && ["REQUESTED","ACCEPTED","PAUSED"].includes(record.state))) {
        await jsonRequest(business.page, `/partnerships/${previous.id}/actions`, "POST", { action:previous.state === "REQUESTED" ? "WITHDRAW" : "END", reason:"Reset the isolated synthetic agreement before this journey" });
      }
      await business.page.goto("/portal/partnerships");
      await business.page.getByLabel("Partner organization",{exact:true}).selectOption(community.organizationId!);
      await business.page.getByLabel("What will you achieve together?",{exact:true}).fill(purpose);
      await business.page.getByLabel("Responsibilities for each partner",{exact:true}).fill("Business collects fictional books; community independently confirms receipt.");
      const request = business.page.waitForResponse(r => new URL(r.url()).pathname === "/api/v1/partnerships" && r.request().method() === "POST");
      await business.page.getByRole("button",{name:"Send partnership request",exact:true}).click();
      const requested = await request; expect(requested.status()).toBe(201);
      const partnership = (await requested.json()).data;
      await community.page.goto("/portal/partnerships");
      const agreement = community.page.getByRole("article").filter({ hasText: purpose });
      await agreement.getByLabel("Action",{exact:true}).selectOption("ACCEPT");
      await agreement.getByLabel("Reason",{exact:true}).fill("Independent synthetic partner consent.");
      await agreement.getByRole("button",{name:"Confirm change",exact:true}).click();
      await expect(agreement.getByText("accepted",{exact:true})).toBeVisible();

      await business.page.goto("/portal/messages");
      await business.page.getByLabel("Activity type",{exact:true}).selectOption("PARTNERSHIP");
      await business.page.getByLabel("Activity ID",{exact:true}).fill(partnership.id);
      const conversationResponse = business.page.waitForResponse(r => new URL(r.url()).pathname === "/api/v1/conversations" && r.request().method() === "POST");
      await business.page.getByRole("button",{name:"Open conversation",exact:true}).click();
      const opened = await conversationResponse; expect(opened.status()).toBe(201);
      const conversation = (await opened.json()).data;
      const message = `Synthetic collection coordination ${marker}`;
      await business.page.getByLabel("Message",{exact:true}).fill(message);
      await business.page.getByRole("button",{name:"Send message",exact:true}).click();
      await expect(business.page.getByRole("log")).toContainText(message);
      await community.page.goto("/portal/messages");
      await community.page.getByLabel("Conversation",{exact:true}).selectOption(conversation.id);
      await expect(community.page.getByRole("log")).toContainText(message);
      expect((await individual.page.request.get(`/api/v1/conversations/${conversation.id}/messages`)).status()).toBe(404);

      await business.page.goto("/portal/campaigns/new");
      await business.page.getByLabel("Campaign title",{exact:true}).fill(purpose);
      await business.page.getByLabel("Shared objective",{exact:true}).fill("Two distinct synthetic donors contribute toward a shared book need.");
      await business.page.getByLabel("Campaign deadline",{exact:true}).fill(localDateTime(180));
      await business.page.getByLabel("Category",{exact:true}).selectOption("BOOKS");
      await business.page.getByLabel("Target quantity",{exact:true}).fill("4");
      await business.page.getByLabel("Unit",{exact:true}).selectOption("UNIT");
      const createResponse = business.page.waitForResponse(r => new URL(r.url()).pathname === "/api/v1/campaigns" && r.request().method() === "POST");
      await business.page.getByRole("button",{name:"Create campaign draft",exact:true}).click();
      const created = await createResponse; expect(created.status()).toBe(201);
      const campaign = (await created.json()).data;
      await expect(business.page).toHaveURL(new RegExp(`/campaigns/${campaign.id}$`));
      async function campaignAction(page: Page, action: string, organizationId?: string) {
        const form = page.locator("form").filter({ has: page.getByRole("heading",{name:"Request campaign participation change",exact:true}) });
        await form.getByLabel("Action",{exact:true}).selectOption(action);
        await form.getByLabel("Organization ID for invitation (optional)",{exact:true}).fill(organizationId ?? "");
        await form.getByLabel("Reason",{exact:true}).fill(`Synthetic ${action.toLowerCase()} decision.`);
        const changed = page.waitForResponse(r => new URL(r.url()).pathname === `/api/v1/campaigns/${campaign.id}/actions` && r.request().method() === "POST");
        await form.getByRole("button",{name:"Request campaign action",exact:true}).click();
        expect((await changed).status()).toBe(200);
      }
      await campaignAction(business.page,"PUBLISH");
      await campaignAction(business.page,"INVITE",community.organizationId!);
      await community.page.goto(`/campaigns/${campaign.id}`);
      await campaignAction(community.page,"JOIN");
      await expect(community.page.getByText("2 organizations participating",{exact:true})).toBeVisible();
      await community.page.goto("/portal/campaigns");
      await expect(community.page.getByRole("link",{name:purpose,exact:true})).toBeVisible();

      await jsonRequest(community.page,`/organizations/${community.organizationId}/capacity`,"PATCH",{ category:"BOOKS",unit:"UNIT",quantity:4,window:{start:future(-5),end:future(180)} });
      const need = await jsonRequest(community.page,"/needs","POST",{ organizationId:community.organizationId,kind:"ITEM",category:"BOOKS",unit:"UNIT",quantity:4,urgency:"URGENT",deadline:future(180),area:"Demo North",publicPin:{latitude:23.81,longitude:90.41},assisted:true,authorityConfirmed:true },201);
      async function contribution(donor: typeof business, organization = false) {
        const listing = await jsonRequest(donor.page,"/donations","POST",{kind:"ITEM",...(organization?{organizationId:donor.organizationId}:{}),title:`Synthetic books ${marker}`,description:"Fictional browser campaign resources only.",category:"BOOKS",unit:"UNIT",quantity:2,area:"Demo North",publicPin:{latitude:23.81,longitude:90.41},pickupPointId:"60000000-0000-4000-8000-000000000001",pickupWindow:{start:future(-5),end:future(150)},condition:"GOOD"},201);
        await jsonRequest(donor.page,`/donations/${listing.id}/actions`,"POST",{action:"PUBLISH",reason:"Synthetic campaign listing"});
        const claim = await jsonRequest(community.page,"/claims","POST",{listingId:listing.id,organizationId:community.organizationId,needId:need.id,quantity:2,method:"SELF_PICKUP"},201);
        const allocation = await jsonRequest(donor.page,`/claims/${claim.id}/actions`,"POST",{action:"APPROVE",reason:"Synthetic campaign approval"});
        await donor.page.goto(`/campaigns/${campaign.id}`);
        const form = donor.page.locator("form").filter({has:donor.page.getByRole("heading",{name:"Contribute resources",exact:true})});
        await form.getByLabel("Contribute as",{exact:true}).selectOption(organization?"ORGANIZATION":"PERSONAL");
        await form.getByLabel("Campaign target",{exact:true}).selectOption(campaign.targets[0].id);
        await form.getByLabel("Quantity",{exact:true}).fill("2");
        await form.getByLabel("Your listing ID (optional)",{exact:true}).fill(listing.id);
        const recorded = donor.page.waitForResponse(r=>new URL(r.url()).pathname===`/api/v1/campaigns/${campaign.id}/contributions`&&r.request().method()==="POST");
        await form.getByRole("button",{name:"Record contribution",exact:true}).click();
        const response=await recorded;expect(response.status()).toBe(201);const pledge=(await response.json()).data;
        await donor.page.getByText("Manage a contribution you own",{exact:true}).click();
        await donor.page.getByLabel("Your contribution ID",{exact:true}).fill(pledge.id);
        await donor.page.getByLabel("Contribution action",{exact:true}).selectOption("LINK_ALLOCATION");
        await donor.page.getByLabel("Allocation ID for linking (optional)",{exact:true}).fill(claim.id);
        await donor.page.getByLabel("Reason for contribution change",{exact:true}).fill("Link the independently approved synthetic allocation.");
        const linked=donor.page.waitForResponse(r=>new URL(r.url()).pathname===`/api/v1/contributions/${pledge.id}/actions`&&r.request().method()==="POST");
        await donor.page.getByRole("button",{name:"Request contribution change",exact:true}).click();
        expect((await linked).status()).toBe(200);
        return {donor,claim,taskId:allocation.taskId};
      }
      const first = await contribution(business,true), second = await contribution(individual);
      await community.page.goto(`/campaigns/${campaign.id}`);
      await expect(community.page.getByText("0 of 4 UNIT confirmed",{exact:true})).toBeVisible();
      await expect(community.page.getByText("Reserved: 4 UNIT",{exact:true})).toBeVisible();
      for (const delivery of [first,second]) {
        for (const stage of ["PICKUP","RECEIPT"]) {
          const token=await jsonRequest(delivery.donor.page,`/tasks/${delivery.taskId}/handover-token`,"POST",{stage});
          await jsonRequest(community.page,`/tasks/${delivery.taskId}/redeem-handover`,"POST",{stage,token:token.token,safetyConfirmed:true});
        }
      }
      await community.page.reload();
      await expect(community.page.getByText("4 of 4 UNIT confirmed",{exact:true})).toBeVisible();
      const fulfilled = await jsonRequest(community.page,`/needs/${need.id}`); expect(fulfilled.fulfilledQuantity).toBe(4);
      await business.page.goto(`/campaigns/${campaign.id}`);
      await campaignAction(business.page,"CLOSE");
      const completed=await jsonRequest(business.page,`/campaigns/${campaign.id}`);expect(completed.status).toBe("COMPLETED");
      const guest=await browser.newContext();try{const page=await guest.newPage();await page.goto(`${process.env.PLAYWRIGHT_BASE_URL}/campaigns/${campaign.id}`);await expect(page.getByText("4 of 4 UNIT confirmed",{exact:true})).toBeVisible();}finally{await guest.close();}
    } finally { await Promise.all([business.context.close(),community.context.close(),individual.context.close()]); }
  });
});
