import {CronJob} from "cron";
import AccountsDatabase from "../classes/AccountsDatabase";
import connectToDatabase from "../db_connect";
async function getDb(): Promise<AccountsDatabase> {
    const database = await connectToDatabase()
    return new AccountsDatabase(database);
}

function processTransfers() {
    const job = new CronJob(
        '0 * * * * *', // At every minute
        async () => {
            let db: AccountsDatabase = await getDb();
            // console.log('[processTransfers.job] Processing transfers every minute');
            await db.processTransfers();
        },
    );

    job.start();
}

export default processTransfers;