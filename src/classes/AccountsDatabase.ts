import {ResultSetHeader, RowDataPacket} from "mysql2/promise";
import Database from "./Database";
import {UserInterface} from "../interfaces/UserInterface";
import moment from "moment";
import Logger from "./Logger";
import logger from "./Logger";

const __LOGGER = new Logger();
const safe_sum_per_trans_nv = 20000;
const safe_sum_per_trans_v = 50000;
const safe_sum_per_day_nv = 30000;
const safe_sum_per_day_v = 100000;

class AccountsDatabase extends Database {
    private async getAccountData(acc_id: number): Promise<RowDataPacket> {
        let [data] = await this.db.query<RowDataPacket[]>("SELECT balance,owner_id,accounts.id,iban,status,verified FROM accounts " +
            "LEFT JOIN users ON owner_id = users.id WHERE accounts.id = ? LIMIT 1", [acc_id])
        if (data.length == 0 || data[0] == undefined) {
            throw new Error('no_such_acc')
        } else {
            return data[0]
        }
    }

    async updateAccountState(acc_id: number, state: string): Promise<boolean> {
        if (['active', 'suspended', 'blocked', 'closed'].indexOf(state) == -1) {
            return false;
        }
        let [res] = await this.db.query<ResultSetHeader>("UPDATE accounts SET status = ? WHERE id = ?", [state, acc_id])
        return res.affectedRows == 1;
    }

    private async updateTransferStatus(op_id: number, status: string): Promise<number> {
        let [resp] = await this.db.query<ResultSetHeader>("UPDATE operations SET status = ? WHERE id = ?", [status, op_id]);
        return resp.affectedRows;
    }

    private async updateBalance(acc_id: number, sum: number): Promise<boolean> {
        if (sum < 0) {
            return false;
        }
        let [res] = await this.db.query<ResultSetHeader>("UPDATE accounts SET balance = ? WHERE id = ?", [acc_id, sum]);
        return res.affectedRows == 1;
    }

    async getUserAccounts(user: UserInterface): Promise<RowDataPacket[]> {
        const [rows] = await this.db.query<RowDataPacket[]>("SELECT id, iban,name,balance,created,status FROM accounts WHERE owner_id = ? AND status != 'disabled'", [user.id]);
        return rows
    }

    async editAccountName(user: UserInterface, account_id: number, new_name: string): Promise<boolean> {
        const [rows] = await this.db.query("UPDATE accounts SET name = ? WHERE id = ? AND owner_id = ?", [new_name, account_id, user.id])
        return true;
    }

    async createAccount(user: UserInterface, name: string): Promise<boolean> {
        let iban = '';

        let [check_name] = await this.db.query<RowDataPacket[]>("SELECT name FROM accounts WHERE name = ? AND owner_id = ?", [name, user.id])
        if (check_name.length > 0) {
            return false;
        }
        while (true) {
            for (let i = 0; i < 25; i++) iban += Math.floor(Math.random() * 10);
            iban = "UK" + iban;
            const [rows] = await this.db.query<RowDataPacket[]>("SELECT iban FROM accounts WHERE iban = ?", [iban])
            if (rows.length == 0) {
                break;
            } else {
                iban = '';
            }
        }
        const date = moment().format("DD.MM.YYYY")
        const [resp] = await this.db.query<ResultSetHeader>("INSERT INTO accounts(owner_id,iban,name,created,status) VALUES(?,?,?,?,?)", [user.id, iban, name, date, 'active'])
        return resp.affectedRows == 1;
    }

    async disableAccount(user: UserInterface, account_id: number): Promise<boolean> {
        const [resp] = await this.db.query<ResultSetHeader>("UPDATE accounts SET status = 'disabled' WHERE owner_id = ? AND id = ?", [user.id, account_id])
        return resp.affectedRows == 1;
    }

    async getLastTransfersForAllAccounts(user: UserInterface, search: string = '',
                                         str_tmstmp: number = moment().startOf('month').unix(),
                                         end_tmstmp: number = moment().unix(), type: string = 'all'): Promise<RowDataPacket[]> {

        let ids_for_search: number[] = [];
        let [accounts_ids] = await this.db.query<RowDataPacket[]>("SELECT id FROM accounts WHERE owner_id = ?", [user.id]);
        if (accounts_ids.length == 0) {
            return []
        }
        for (let acc_id of accounts_ids) {
            ids_for_search.push(parseInt(acc_id.id))
        }

        const placeholders = ids_for_search.map(() => '?').join(',');
        let sql = '';
        let additional_where = ''
        if (type != 'all' && ['sepa', 'transfer', 'withdraw', 'deposit'].includes(type)) {
            additional_where = ` AND type = '${type}'`
        }
        if (search != '') {
            sql = `
          SELECT * FROM operations 
          WHERE (sender IN (${placeholders}) 
             OR receiver IN (${placeholders})) AND (time >= ? AND time <= ?) AND (note LIKE ? OR delta LIKE ?) ${additional_where}
        `;
        } else {
            sql = `
          SELECT * FROM operations 
          WHERE (sender IN (${placeholders}) 
             OR receiver IN (${placeholders})) AND (time >= ? AND time <= ?) ${additional_where}
        `;
        }
        let arr_to_pass: any[] = [...ids_for_search, ...ids_for_search, str_tmstmp, end_tmstmp];
        if (search != '') {
            arr_to_pass.push(`%${search}%`)
            arr_to_pass.push(`%${search}%`)
        }
        let [resp] = await this.db.query<RowDataPacket[]>(sql, arr_to_pass)
        return resp;
    }

    async getLastTransferForAccount(user: UserInterface, account_id: number, search: string = '',
                                    str_tmstmp: number = moment().startOf('month').unix(),
                                    end_tmstmp: number = moment().unix(), type: string = 'all'): Promise<RowDataPacket[]> {
        let [check_if_owner] = await this.db.query<RowDataPacket[]>("SELECT id FROM accounts WHERE owner_id = ? AND id = ?", [user.id, account_id]);
        let additional_where = '';
        if (type != 'all' && ['sepa', 'transfer', 'withdraw', 'deposit'].includes(type)) {
            additional_where = ` AND type = '${type}'`
        }
        if (check_if_owner.length == 1) {
            if (search != '') {
                let [rows] = await this.db.query<RowDataPacket[]>("SELECT * FROM operations WHERE (receiver = ? OR sender = ?) " +
                    `AND (note LIKE ? OR delta LIKE ?) AND (time >= ? AND time <= ?) ${additional_where}`,
                    [account_id, account_id, `%${search}%`, `%${search}%`, str_tmstmp, end_tmstmp]);
                return rows;
            } else {
                let [rows] = await this.db.query<RowDataPacket[]>("SELECT * FROM operations WHERE (receiver = ? OR sender = ?) " +
                    `AND (time >= ? AND time <= ?) ${additional_where}`,
                    [account_id, account_id, str_tmstmp, end_tmstmp]);
                return rows;
            }
        } else {
            throw new Error('wrong_user')
        }
    }

    async makeTransfer(user: UserInterface, acc_id: number, receiver: number, sum: number, note: string, category: number = 0): Promise<boolean> {
        if (acc_id == receiver) {
            return false;
        }
        let [check_if_owner] = await this.db.query<RowDataPacket[]>("SELECT id,balance FROM accounts WHERE owner_id = ? AND id = ?", [user.id, acc_id]);
        if (check_if_owner.length != 1) {
            return false;
        }
        if (check_if_owner[0] != undefined) {
            if ((parseFloat(check_if_owner[0].balance) - sum) < 0) {
                return false;
            }
        } else {
            return false
        }
        let [check_if_receiver_exists] = await this.db.query<RowDataPacket[]>("SELECT id FROM accounts WHERE id = ?", [receiver]);
        if (check_if_receiver_exists.length != 1) {
            return false;
        }
        let [res] = await this.db.query<ResultSetHeader>("INSERT INTO operations(sender,receiver,delta,note,status,time,type,code)" +
            " VALUES(?,?,?,?,?,?,?)", [acc_id, receiver, sum, note, 'pending', moment().unix(), 'transfer', category])
        return res.affectedRows == 1;
    }

    async processTransfers(): Promise<number> {
        const [pending_transfers] = await this.db.query<RowDataPacket[]>("SELECT id,sender,receiver,delta FROM operations WHERE status = 'pending'");
        if (pending_transfers.length == 0) {
            return 0;
        }
        try {
            let rows_processed = 0;
            for (let operation of pending_transfers) {
                let balance = 0;
                try {
                    let sender_acc = await this.getAccountData(parseInt(operation.sender))

                    if (sender_acc.status != 'active') {
                        __LOGGER.errorLog(`Transaction #${operation.id} canceled - account #${operation.sender} not active`)
                        throw new Error("acc_not_active");
                    }
                    if (parseInt(sender_acc.verified) == 0 && parseFloat(operation.delta) >= safe_sum_per_trans_nv) {
                        __LOGGER.errorLog(`Transaction #${operation.id} canceled - account #${operation.sender}, sum per transaction ${operation.delta}/${safe_sum_per_trans_nv}`)
                        throw new Error("Acc_not_verified_too_big_sum");
                    } else if (parseInt(sender_acc.verified) == 1 && parseFloat(operation.delta) >= safe_sum_per_trans_v) {
                        __LOGGER.errorLog(`Transaction #${operation.id} canceled - account #${operation.sender}, sum per transaction ${operation.delta}/${safe_sum_per_trans_v}`)
                        throw new Error("Too_big_sum_per_trans");
                    }
                    balance = parseFloat(sender_acc.balance) - parseFloat(operation.delta);
                } catch (e) {
                    rows_processed += await this.updateTransferStatus(parseInt(operation.id), 'canceled');
                    continue;
                }
                if (balance < 0) {
                    rows_processed += await this.updateTransferStatus(parseInt(operation.id), 'canceled');
                } else {
                    let sender_balance = balance;
                    let receiver_balance = 0;
                    if (operation.receiver > 0) {
                        let [receiver] = await this.db.query<RowDataPacket[]>("SELECT balance FROM accounts WHERE id = ? LIMIT 1", [operation.receiver])
                        if (receiver.length == 1 && receiver[0] != undefined) {
                            receiver_balance = parseFloat(receiver[0].balance) + parseFloat(operation.delta);
                        } else {
                            continue;
                        }
                    } else {
                        receiver_balance = 0;
                    }
                    try {
                        await this.db.beginTransaction()
                        if (parseInt(operation.sender) > 0) {
                            let res_1 = await this.updateBalance(sender_balance, operation.sender);
                            if (!res_1) {
                                __LOGGER.errorLog(`Transaction #${operation.id} canceled - account (sender) #${operation.receiver} not exists`)
                                throw new Error('err_processing_payment');
                            }
                        }
                        if (parseInt(operation.receiver) > 0) {
                            let res_2 = await this.updateBalance(receiver_balance, operation.receiver);
                            if (!res_2) {
                                __LOGGER.errorLog(`Transaction #${operation.id} canceled - account (receiver) #${operation.receiver} not exists`)
                                throw new Error('err_processing_payment');
                            }
                        }
                        rows_processed += await this.updateTransferStatus(operation.id, 'done');
                        await this.db.commit()
                    } catch (e) {
                        await this.db.rollback()
                    }
                }
            }
            console.log(`Transfers processed - ${rows_processed}`)
            return rows_processed;
        } catch (e) {
            return 0
        }
    }

    async checkForSuspicious(): Promise<number> {
        let start_timestamp = moment().unix() - (60 * 60 * 24);
        let [ids] = await this.db.query<RowDataPacket[]>("SELECT DISTINCT sender FROM operations WHERE time >= ? AND time <= ? AND sender > 0", [start_timestamp, moment().unix()])
        let senders_ids = ids.map((x) => x.sender);

        if (senders_ids.length > 0) {
            for (const sender of senders_ids) {
                let [days_sum] = await this.db.query<RowDataPacket[]>("SELECT SUM(delta) as day_sum,verified FROM operations " +
                    "LEFT JOIN accounts ON operations.sender = accounts.id LEFT JOIN users ON accounts.owner_id = users.id" +
                    " WHERE sender = ? AND time >= ? AND time <= ?", [sender, start_timestamp, moment().unix()])
                if (days_sum.length > 0 && days_sum[0] != undefined) {
                    let real_sum = parseFloat(days_sum[0].day_sum);
                    let verif = parseFloat(days_sum[0].verified)
                    if (verif == 1 && real_sum > safe_sum_per_day_v) {
                        await this.updateAccountState(sender, 'suspended');
                        __LOGGER.errorLog(`Suspended verified account - ${sender}, sum per day ${real_sum}/${safe_sum_per_day_v}`)
                    } else if (verif == 0 && real_sum > safe_sum_per_day_nv) {
                        await this.updateAccountState(sender, 'suspended');
                        __LOGGER.errorLog(`Suspended not verified account - ${sender}, sum per day ${real_sum}/${safe_sum_per_day_nv}`)
                    }
                } else {
                    __LOGGER.errorLog(`Error in logic, SENDER - ${sender}`)
                }
            }
        }
        console.log(`Checked ${senders_ids.length} accounts`)
        return senders_ids.length;
    }

    async withdrawCash(user: UserInterface, acc_id: number, sum: number): Promise<boolean> {
        let acc_data = await this.getAccountData(acc_id);
        let new_sum = parseFloat(acc_data.balance) - sum;
        if (new_sum < 0) {
            return false;
        }
        if (acc_data.status != 'active') {
            return false;
        }

        let [res] = await this.db.query<ResultSetHeader>("INSERT INTO operations(sender,receiver,delta,note,status,time,type) VALUES(?,'-1',?,?,'pending',?,'withdraw')", [acc_id, sum, '', moment().unix()])
        return res.affectedRows == 1;
    }

    async depositCash(user: UserInterface, acc_id: number, sum: number): Promise<boolean> {
        let acc_data = await this.getAccountData(acc_id);
        let new_sum = parseFloat(acc_data.balance) + sum;
        if (new_sum < 0) {
            return false;
        }
        if (acc_data.status != 'active') {
            return false;
        }
        let [res] = await this.db.query<ResultSetHeader>("INSERT INTO operations(sender,receiver,delta,note,status,time,type)" +
            " VALUES('-1',?,?,?,'pending',?,'deposit')", [acc_id, sum, '', moment().unix()])
        return res.affectedRows == 1;
    }

    async getExtendedDataOnTransaction(user: UserInterface, transaction_id: number): Promise<RowDataPacket> {
        if (transaction_id <= 0) {
            return [] as RowDataPacket;
        }

        let [transaction_data] = await this.db.query<RowDataPacket[]>(
            "SELECT operations.id as id,time,delta,type,note, acc_sender.iban as sender_iban,acc_receiver.iban as receiver_iban," +
            "user_sender.username as sender_username,user_receiver.username as receiver_username " +
            "FROM operations " +
            "LEFT JOIN accounts as acc_sender ON operations.sender = acc_sender.id " +
            "LEFT JOIN accounts as acc_receiver ON operations.receiver = acc_receiver.id " +
            "LEFT JOIN users as user_sender ON acc_sender.owner_id = user_sender.id " +
            "LEFT JOIN users as user_receiver ON acc_receiver.owner_id = user_receiver.id " +
            "WHERE operations.id = ? AND (user_sender.id = ? OR user_receiver.id = ?)LIMIT 1",
            [transaction_id, user.id, user.id]);
        if (transaction_data.length > 0 && transaction_data[0] != undefined) {
            return transaction_data[0]
        } else {
            return [] as RowDataPacket;
        }
    }

    async getAccountBalance(user: UserInterface, account_id: number): Promise<number> {
        let [rows] = await this.db.query<RowDataPacket[]>("SELECT balance FROM accounts WHERE id = ? AND owner_id = ? LIMIT 1", [account_id, user.id])
        if (rows.length == 1 && rows[0] != undefined) {
            return rows[0].balance;
        } else {
            __LOGGER.errorLog(`[ACCOUNT MISMATCH] USER ${user.id} TRYING TO GET #${account_id} account balance`)
            return 0;
        }
    }
}

// INTERNAL IDS

// -1 ------ BANK


export default AccountsDatabase;