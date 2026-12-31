import { expect, test, type Page } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import sharp from "sharp";
import { jsonRequest, localDateTime, localIntegrationEnabled, localPersonas } from "./support/local-accounts";

test.use({ trace:"off", screenshot:"off", video:"off" });
test.describe("real disposable enhancement workflows",()=>{
  test.skip(!localIntegrationEnabled,"Requires the explicitly authorized disposable local runner.");
  test("in-kind confirmation, waste reports, fresh templates, photos and consented staff persist",async({browser}, testInfo)=>{
    test.setTimeout(180_000);
    const persona=await localPersonas(browser);
    const business=await persona("businessA"), sponsor=await persona("sponsor"), handler=await persona("handler");
    const marker=randomUUID().slice(0,8);
    const mutation=(page:Page,path:string)=>page.waitForResponse(r=>new URL(r.url()).pathname===`/api/v1${path}`&&r.request().method()==="POST");
    try{
      await sponsor.page.goto("/portal/sponsor");
      await sponsor.page.getByLabel("Support type",{exact:true}).selectOption("PACKAGING");
      await sponsor.page.getByLabel("Recipient organization",{exact:true}).fill(business.organizationId!);
      await sponsor.page.getByLabel("Available quantity or capacity",{exact:true}).fill("3");
      await sponsor.page.getByLabel("Unit",{exact:true}).selectOption("BOX");
      await sponsor.page.getByLabel("Available from",{exact:true}).fill(localDateTime(-5));
      await sponsor.page.getByLabel("Available until",{exact:true}).fill(localDateTime(60));
      const offered=mutation(sponsor.page,"/sponsor-offers");
      await sponsor.page.getByRole("button",{name:"Publish in-kind offer",exact:true}).click();
      const offerResponse=await offered;expect(offerResponse.status()).toBe(201);const offer=(await offerResponse.json()).data;
      async function offerAction(page:Page,action:string){
        await page.goto("/portal/sponsor");
        const card=page.getByRole("listitem").filter({hasText:offer.id});
        await card.getByLabel("Action",{exact:true}).selectOption(action);
        await card.getByLabel("Reason",{exact:true}).fill(`Synthetic ${action.toLowerCase()} ${marker}`);
        const changed=mutation(page,`/sponsor-offers/${offer.id}/actions`);
        await card.getByRole("button",{name:"Confirm change",exact:true}).click();
        const response=await changed;expect(response.status()).toBe(200);return(await response.json()).data;
      }
      expect((await offerAction(business.page,"ACCEPT")).state).toBe("ACCEPTED");
      expect((await offerAction(sponsor.page,"REPORT_FULFILMENT")).state).toBe("FULFILMENT_REPORTED");
      expect((await offerAction(business.page,"CONFIRM_FULFILMENT")).state).toBe("FULFILLED");

      await business.page.goto("/portal/analytics");
      const recordForm=business.page.locator("form").filter({has:business.page.getByRole("heading",{name:"Record production and surplus",exact:true})});
      const date=new Date(Date.now()-(testInfo.retry+1)*86_400_000).toISOString().slice(0,10);
      await recordForm.getByLabel("Record date",{exact:true}).fill(date);
      await recordForm.getByLabel("Resource category",{exact:true}).selectOption("PACKAGED_FOOD");
      await recordForm.getByLabel("Unit",{exact:true}).selectOption("UNIT");
      await recordForm.getByLabel("Measurement basis",{exact:true}).selectOption("DECLARED");
      for(const [label,value]of[["Produced","10"],["Surplus","5"],["Rescued","2"],["Discarded","1"]])await recordForm.getByLabel(`${label.toLowerCase()} quantity`,{exact:true}).fill(value);
      const record=mutation(business.page,`/organizations/${business.organizationId}/waste-records`);
      await recordForm.getByRole("button",{name:"Save waste record",exact:true}).click();
      expect((await record).status()).toBe(201);
      const dated=business.page.getByRole("article").filter({has:business.page.getByRole("heading",{name:"Dated records",exact:true})});
      await expect(dated.getByRole("row").filter({hasText:date})).toContainText("declared");
      const download=business.page.waitForEvent("download");
      await business.page.getByRole("button",{name:"Download CSV export",exact:true}).click();
      const file=await download;expect(file.suggestedFilename()).toBe("orpon-confirmed-impact.csv");
      expect(await readFile((await file.path())!,"utf8")).toContain("Confirmed handovers");

      await business.page.goto("/portal/templates");
      const name=`Synthetic reusable books ${marker}`;
      await business.page.getByLabel("Template name",{exact:true}).fill(name);
      await business.page.getByLabel("Listing title",{exact:true}).fill(name);
      await business.page.getByLabel("Reusable description",{exact:true}).fill("Fictional books with fresh pickup details required for every draft.");
      await business.page.getByLabel("Resource category",{exact:true}).selectOption("BOOKS");
      await business.page.getByLabel("Unit",{exact:true}).selectOption("UNIT");
      const savedTemplate=mutation(business.page,"/listing-templates");
      await business.page.getByRole("button",{name:"Save template",exact:true}).click();
      const templateResponse=await savedTemplate;expect(templateResponse.status()).toBe(201);const template=(await templateResponse.json()).data;
      await business.page.getByRole("listitem").filter({hasText:name}).getByRole("link",{name:"Start a fresh donation",exact:true}).click();
      await expect(business.page.getByLabel("Title",{exact:true})).toHaveValue(name);
      await expect(business.page.getByLabel("Quantity",{exact:true})).toHaveValue("");
      await business.page.getByLabel("Quantity",{exact:true}).fill("2");
      await business.page.getByLabel("Neighborhood or town",{exact:true}).fill("Demo North");
      await business.page.getByLabel("Approximate latitude",{exact:true}).fill("23.81");
      await business.page.getByLabel("Approximate longitude",{exact:true}).fill("90.41");
      await business.page.getByLabel("Pickup opens",{exact:true}).fill(localDateTime(-5));
      await business.page.getByLabel("Pickup closes",{exact:true}).fill(localDateTime(60));
      await business.page.getByLabel("Approved pickup point",{exact:true}).fill("60000000-0000-4000-8000-000000000001");
      await business.page.getByRole("button",{name:"Review donation",exact:true}).click();
      const created=mutation(business.page,`/listing-templates/${template.id}/create-draft`);
      await business.page.getByRole("button",{name:"Save donation",exact:true}).click();
      const draftResponse=await created;expect(draftResponse.status()).toBe(201);const draft=(await draftResponse.json()).data;expect(draft.status).toBe("DRAFT");
      await business.page.getByRole("link",{name:"View saved donation",exact:true}).click();
      await expect(business.page.getByRole("heading",{name,exact:true})).toBeVisible();
      const bytes=await sharp({create:{width:16,height:16,channels:3,background:"#ff00ff"}}).png().toBuffer();
      await business.page.getByLabel("Resource photo",{exact:true}).setInputFiles({name:"synthetic.png",mimeType:"image/png",buffer:bytes});
      const [image] = await Promise.all([
        business.page.waitForResponse(r => new URL(r.url()).pathname === `/api/v1/donations/${draft.id}/photos` && r.request().method() === "POST", { timeout: 15_000 }),
        business.page.getByRole("button",{name:"Upload resource photo",exact:true}).click(),
      ]);
      expect(image.status()).toBe(201);
      await expect(business.page.getByRole("img",{name:`Resource: ${name}`,exact:true})).toBeVisible();
      await business.page.getByRole("button",{name:"Remove photo",exact:true}).click();
      await expect(business.page.getByRole("img",{name:`Resource: ${name}`,exact:true})).toHaveCount(0);

      const previousTeam = await jsonRequest(business.page, `/organizations/${business.organizationId}/members`);
      if (previousTeam.some((member: {userId:string;state:string}) => member.userId === handler.account.userId && member.state !== "REVOKED")) {
        await jsonRequest(business.page, `/organizations/${business.organizationId}/members/${handler.account.userId}/actions`, "POST", { action:"REVOKE", reason:"Reset the isolated synthetic invitation before this journey" });
      }
      await business.page.goto("/portal/team");
      await business.page.getByLabel("Account user ID",{exact:true}).fill(handler.account.userId);
      const invitation=mutation(business.page,`/organizations/${business.organizationId}/members`);
      await business.page.getByRole("button",{name:"Invite staff member",exact:true}).click();
      expect((await invitation).status()).toBe(200);
      await handler.page.goto("/portal/team");
      await handler.page.getByLabel("Invitation decision",{exact:true}).selectOption("ACCEPT");
      await handler.page.getByLabel("Decision reason",{exact:true}).fill("Independent synthetic staff consent.");
      const accepted=mutation(handler.page,`/organizations/${business.organizationId}/members/${handler.account.userId}/actions`);
      await handler.page.getByRole("button",{name:"Confirm invitation decision",exact:true}).click();
      expect((await accepted).status()).toBe(200);
      const member=await jsonRequest(handler.page,"/me");expect(member.memberships.some((entry:{organizationId:string;role:string;state:string})=>entry.organizationId===business.organizationId&&entry.role==="STAFF"&&entry.state==="ACTIVE")).toBe(true);expect(member.roles).not.toContain("ADMIN");
      await business.page.reload();
      const staff=business.page.getByRole("listitem").filter({hasText:handler.account.userId});
      await staff.getByLabel("Revocation reason",{exact:true}).fill("Synthetic team workflow complete.");
      const revoked=mutation(business.page,`/organizations/${business.organizationId}/members/${handler.account.userId}/actions`);
      await staff.getByRole("button",{name:"Revoke member access",exact:true}).click();
      expect((await revoked).status()).toBe(200);
      expect((await handler.page.request.get(`/api/v1/organizations/${business.organizationId}/members`)).status()).toBe(404);
    }finally{await Promise.all([business.context.close(),sponsor.context.close(),handler.context.close()]);}
  });
});
