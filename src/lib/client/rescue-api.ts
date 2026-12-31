import { z } from "zod";
import { rescueEndpoints as endpoints } from "@/contracts";
import { requestEndpoint as request } from "./api";

// All P2 wire shapes come from the owner's frozen contract, revision 1.0.0-p2.
export const rescueApi = {
  listDonations: (query: z.input<typeof endpoints.listDonations.query> = {}) =>
    request(endpoints.listDonations, { query }),
  createDonation: (body: z.input<typeof endpoints.createDonation.input>) =>
    request(endpoints.createDonation, { body }),
  getDonation: (id: string) => request(endpoints.getDonation, { id }),
  updateDonation: (
    id: string,
    body: z.input<typeof endpoints.updateDonation.input>,
  ) => request(endpoints.updateDonation, { id, body }),
  deleteDonation: (
    id: string,
    body: z.input<typeof endpoints.deleteDonation.input>,
  ) => request(endpoints.deleteDonation, { id, body }),
  donationAction: (
    id: string,
    body: z.input<typeof endpoints.donationAction.input>,
  ) => request(endpoints.donationAction, { id, body }),
  myDonations: (query: z.input<typeof endpoints.myDonations.query> = {}) =>
    request(endpoints.myDonations, { query }),
  reviewFood: (id: string, body: z.input<typeof endpoints.reviewFood.input>) =>
    request(endpoints.reviewFood, { id, body }),
  listNeeds: (query: z.input<typeof endpoints.listNeeds.query> = {}) =>
    request(endpoints.listNeeds, { query }),
  createNeed: (body: z.input<typeof endpoints.createNeed.input>) =>
    request(endpoints.createNeed, { body }),
  getNeed: (id: string) => request(endpoints.getNeed, { id }),
  updateNeed: (id: string, body: z.input<typeof endpoints.updateNeed.input>) =>
    request(endpoints.updateNeed, { id, body }),
  needAction: (id: string, body: z.input<typeof endpoints.needAction.input>) =>
    request(endpoints.needAction, { id, body }),
  myNeeds: (query: z.input<typeof endpoints.myNeeds.query> = {}) =>
    request(endpoints.myNeeds, { query }),
  getCapacity: (id: string) => request(endpoints.getCapacity, { id }),
  updateCapacity: (
    id: string,
    body: z.input<typeof endpoints.updateCapacity.input>,
  ) => request(endpoints.updateCapacity, { id, body }),
  matches: (query: z.input<typeof endpoints.matches.query>) =>
    request(endpoints.matches, { query }),
  createClaim: (body: z.input<typeof endpoints.createClaim.input>) =>
    request(endpoints.createClaim, { body }),
  listClaims: (query: z.input<typeof endpoints.listClaims.query> = {}) =>
    request(endpoints.listClaims, { query }),
  getClaim: (id: string) => request(endpoints.getClaim, { id }),
  claimAction: (
    id: string,
    body: z.input<typeof endpoints.claimAction.input>,
  ) => request(endpoints.claimAction, { id, body }),
  listTasks: (query: z.input<typeof endpoints.listTasks.query> = {}) =>
    request(endpoints.listTasks, { query }),
  getTask: (id: string) => request(endpoints.getTask, { id }),
  taskAction: (id: string, body: z.input<typeof endpoints.taskAction.input>) =>
    request(endpoints.taskAction, { id, body }),
  handoverToken: (
    id: string,
    body: z.input<typeof endpoints.handoverToken.input>,
  ) => request(endpoints.handoverToken, { id, body }),
  redeemHandover: (
    id: string,
    body: z.input<typeof endpoints.redeemHandover.input>,
  ) => request(endpoints.redeemHandover, { id, body }),
  createReport: (body: z.input<typeof endpoints.createReport.input>) =>
    request(endpoints.createReport, { body }),
  listReports: (query: z.input<typeof endpoints.listReports.query> = {}) =>
    request(endpoints.listReports, { query }),
  decideReport: (
    id: string,
    body: z.input<typeof endpoints.decideReport.input>,
  ) => request(endpoints.decideReport, { id, body }),
  createIncident: (
    id: string,
    body: z.input<typeof endpoints.createIncident.input>,
  ) => request(endpoints.createIncident, { id, body }),
  recallBatch: (
    id: string,
    body: z.input<typeof endpoints.recallBatch.input>,
  ) => request(endpoints.recallBatch, { id, body }),
  listIncidents: (query: z.input<typeof endpoints.listIncidents.query> = {}) =>
    request(endpoints.listIncidents, { query }),
};
