import merchantJson from "../../data/merchant.json";
import customersJson from "../../data/customers.json";
import transactionsJson from "../../data/transactions.json";
import peersJson from "../../data/peers.json";
import type { Customer, Merchant, Peer, Txn } from "../types";

export const merchant: Merchant = merchantJson;
export const customers: Customer[] = customersJson;
export const transactions = transactionsJson as Txn[];
export const peers: Peer[] = peersJson;
export const customerById = new Map(customers.map(customer => [customer.id, customer]));
