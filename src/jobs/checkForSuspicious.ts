import {CronJob} from "cron";
import AccountsDatabase from "../classes/AccountsDatabase";
import connectToDatabase from "../db_connect";

async function getDb(): Promise<AccountsDatabase> {
    const database = await connectToDatabase()
    return new AccountsDatabase(database);
}

function checkForSuspicious() {
    const job = new CronJob(
        '0 * * * * *', // At every minute
        async () => {
            let db: AccountsDatabase = await getDb();
            // console.log('[checkForSuspicious.job] Checking for suspicious transactions in one day');
            await db.checkForSuspicious();
        },
    );

    job.start();
}

export default checkForSuspicious;