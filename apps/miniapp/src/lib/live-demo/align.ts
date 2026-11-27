// The browser mock kept in step with the demo room (F06e plan D1): every message the demo panel sends to the room is
// applied to the mock's state too, so the mock answers a bid as the server behind that room would — bids used, spent,
// balance and limits, registration, the leader, the drop's status and clock, and the feed (the next 201's
// seq is the room's seq + 1). The room is the source of truth here: whatever it is told, the mock follows.
import { closeDrop, publicBid, type MockDb } from "@drop/api/mocks";
import type { DropMessage } from "@drop/live";

export function alignMock(
  db: MockDb,
  dropId: string,
  messages: readonly DropMessage[],
  now: Date,
): void {
  const drop = db.drops[dropId];
  if (!drop) throw new Error(`The mock has no drop ${dropId}.`);
  for (const message of messages) {
    if (message.dropId !== dropId) continue;
    switch (message.type) {
      case "snapshot":
        drop.status = message.status;
        drop.startAt = message.startAt;
        drop.deadlineAt = message.deadlineAt;
        drop.phases = message.phases.map((phase) => ({ ...phase }));
        drop.ladderSantim = [...message.ladderSantim];
        drop.entryFeeSantim = message.entryFeeSantim;
        drop.maxSpendSantim = message.maxSpendSantim;
        drop.bidCount = message.bidCount;
        drop.registeredCount = message.registeredCount;
        // The socket's rows have no bid number or hashes: the mock's placeholders (`publicBid`).
        db.bids[dropId] = [...message.recentBids]
          .sort((a, b) => a.seq - b.seq)
          .reduce<MockDb["bids"][string]>((feed, row) => {
            feed.push(
              publicBid(feed, {
                seq: row.seq,
                handle: row.handle,
                phoneMask: row.phoneMask ?? null,
                acceptedAt: row.at,
              }),
            );
            return feed;
          }, []);
        db.leaders[dropId] = message.leaderHandle;
        break;
      case "bid": {
        // A bid the room never heard of (the user's own 201, not pushed) gives way to the room's.
        const feed = (db.bids[dropId] ?? []).filter((row) => row.seq < message.bid.seq);
        feed.push(
          publicBid(feed, {
            seq: message.bid.seq,
            handle: message.bid.handle,
            phoneMask: message.bid.phoneMask ?? null,
            acceptedAt: message.bid.at,
          }),
        );
        db.bids[dropId] = feed;
        drop.bidCount = message.bidCount;
        drop.deadlineAt = message.deadlineAt;
        db.leaders[dropId] = message.leaderHandle;
        break;
      }
      // 0.13.0 (B21): the lobby is what a user who hasn't joined gets: the drop's clock and counts, and no entry.
      case "lobby":
      case "lobby.tick":
        drop.status = message.status;
        drop.deadlineAt = message.deadlineAt;
        drop.bidCount = message.bidCount;
        drop.registeredCount = message.registeredCount;
        delete db.myDrops[dropId];
        break;
      case "you":
        if (message.isRegistered) {
          db.myDrops[dropId] = {
            registeredAt: db.myDrops[dropId]?.registeredAt ?? now.toISOString(),
            entryPaidSantim: message.entryPaidSantim,
            bidsUsed: message.bidsUsed,
            spentSantim: message.spentSantim,
          };
        } else {
          delete db.myDrops[dropId];
        }
        db.wallet.balanceSantim = message.balanceSantim;
        Object.assign(db.me.limits, {
          todaySpentSantim: message.todaySpentSantim,
          dailyLimitSantim: message.dailyLimitSantim,
          monthSpentSantim: message.monthSpentSantim,
          monthlyLimitSantim: message.monthlyLimitSantim,
        });
        db.me.breakUntil = message.breakUntil;
        if (message.isLeader) db.leaders[dropId] = db.me.handle;
        else if (db.leaders[dropId] === db.me.handle) db.leaders[dropId] = null;
        break;
      case "paused":
        drop.status = "PAUSED";
        break;
      case "resumed":
        drop.status = "LIVE";
        drop.deadlineAt = message.deadlineAt;
        break;
      case "closed":
        // AWARDED or NO_WINNER (CLOSED is reserved), with the result and the winner's award the result page reads
        // (F06h plan D5).
        closeDrop(db, dropId, message);
        break;
      case "cancelled":
        drop.status = "CANCELLED";
        break;
      default:
        // registered, started, phase.soon, postponed: nothing a bid's answer depends on.
        break;
    }
  }
}
