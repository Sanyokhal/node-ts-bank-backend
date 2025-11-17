import {RowDataPacket} from "mysql2/promise";
import Database from "./Database";
import moment from "moment";
import {UserInterface} from "../interfaces/UserInterface";

const TRANSACTION_CODES: Record<number, string> = {
    0: "Personal",
    1: "Restaurants",
    2: "Clothing",
    3: "Fun",
    4: "Flowers",
    5: "Groceries",
    6: "Transportation"
}

class StatisticsDatabase extends Database {
    private getKeyByValue(value: string): number {
        for (let transactioncodesKey in TRANSACTION_CODES) {
            if (TRANSACTION_CODES[transactioncodesKey] == value) {
                return parseInt(transactioncodesKey);
            }
        }
        return 0;
    }

    async getTotal(user: UserInterface, str_tmstmp: number = moment().startOf('month').unix(),
                   end_tmstmp: number = moment().unix()): Promise<Record<string, number>> {
        let ids_for_search: number[] = [];
        let total_income_sum = 0;
        let total_income_trans = 0;
        let total_outflow_sum = 0;
        let total_outflow_trans = 0;
        let [accounts_ids] = await this.db.query<RowDataPacket[]>("SELECT id FROM accounts WHERE owner_id = ?", [user.id]);
        if (accounts_ids.length == 0) {
            return {
                "income_sum": total_income_sum,
                "income_trans": total_income_trans,
                "outflow_sum": total_outflow_sum,
                "outflow_trans": total_outflow_trans
            }
        }
        for (let acc_id of accounts_ids) {
            ids_for_search.push(parseInt(acc_id.id))
        }
        const placeholders = ids_for_search.map(() => '?').join(',');
        let [income_rows] = await this.db.query<RowDataPacket[]>("SELECT SUM(delta) as income_sum, " +
            `COUNT(id) as op_total FROM operations WHERE time >= ? AND time <= ? AND receiver IN (${placeholders})`,
            [str_tmstmp, end_tmstmp, ...ids_for_search]);
        if (income_rows.length > 0 && income_rows[0] != undefined) {
            total_income_sum = parseFloat(income_rows[0].income_sum || 0)
            total_income_trans = parseInt(income_rows[0].op_total || 0)
        }
        let [outflow_rows] = await this.db.query<RowDataPacket[]>("SELECT SUM(delta) as income_sum, " +
            `COUNT(id) as op_total FROM operations WHERE time >= ? AND time <= ? AND sender IN (${placeholders})`,
            [str_tmstmp, end_tmstmp, ...ids_for_search]);
        if (outflow_rows.length > 0 && outflow_rows[0] != undefined) {
            total_outflow_sum = parseFloat(outflow_rows[0].income_sum || 0)
            total_outflow_trans = parseInt(outflow_rows[0].op_total || 0)
        }
        return {
            "income_sum": total_income_sum,
            "income_trans": total_income_trans,
            "outflow_sum": total_outflow_sum,
            "outflow_trans": total_outflow_trans
        }
    }

    async getTotalForAccount(user: UserInterface, acc_id: number, str_tmstmp: number = moment().startOf('month').unix(),
                             end_tmstmp: number = moment().unix()): Promise<Record<string, number>> {
        let total_income_sum = 0;
        let total_income_trans = 0;
        let total_outflow_sum = 0;
        let total_outflow_trans = 0;
        let [income_rows] = await this.db.query<RowDataPacket[]>("SELECT SUM(delta) as income_sum, " +
            `COUNT(id) as op_total FROM operations WHERE time >= ? AND time <= ? AND receiver = ?`,
            [str_tmstmp, end_tmstmp, acc_id]);
        if (income_rows.length > 0 && income_rows[0] != undefined) {
            total_income_sum = parseFloat(income_rows[0].income_sum || 0)
            total_income_trans = parseInt(income_rows[0].op_total || 0)
        }
        let [outflow_rows] = await this.db.query<RowDataPacket[]>("SELECT SUM(delta) as income_sum, " +
            `COUNT(id) as op_total FROM operations WHERE time >= ? AND time <= ? AND sender = ?`,
            [str_tmstmp, end_tmstmp, acc_id]);
        if (outflow_rows.length > 0 && outflow_rows[0] != undefined) {
            total_outflow_sum = parseFloat(outflow_rows[0].income_sum || 0)
            total_outflow_trans = parseInt(outflow_rows[0].op_total || 0)
        }
        return {
            "income_sum": total_income_sum,
            "income_trans": total_income_trans,
            "outflow_sum": total_outflow_sum,
            "outflow_trans": total_outflow_trans
        }
    }

    async getTotalByMonth(user: UserInterface, str_tmstmp: number = moment().startOf('month').unix(),
                          end_tmstmp: number = moment().unix()): Promise<Record<string, Record<string, number>>> {
        let month_qty = moment.unix(end_tmstmp).diff(moment.unix(str_tmstmp), 'months')
        let data_to_return: Record<string, Record<string, number>> = {};
        let last_timestamp = str_tmstmp;
        for (let i = 0; i <= month_qty; i++) {
            let month_start = moment.unix(last_timestamp).startOf('month').unix();
            let month_end = moment.unix(last_timestamp).endOf('month').unix();
            let month_key = moment.unix(month_start).format("MM_YYYY")
            data_to_return[`${month_key}`] = await this.getTotal(user, month_start, month_end)
            last_timestamp = month_end + 1;
        }
        return data_to_return;
    }

    async getByCategories(user: UserInterface, str_tmstmp: number = moment().startOf('month').unix(),
                          end_tmstmp: number = moment().unix()): Promise<Record<string, Record<string, number>>> {
        let ids_for_search: number[] = [];
        let object_to_return: Record<string, Record<string, number>> = {};
        for (let val in TRANSACTION_CODES) {
            let key = TRANSACTION_CODES[val]
            object_to_return[`${key}`] = {
                'sum': 0,
                'transactions': 0
            }
        }
        let [accounts_ids] = await this.db.query<RowDataPacket[]>("SELECT id FROM accounts WHERE owner_id = ?", [user.id]);
        if (accounts_ids.length == 0) {
            return object_to_return;
        }
        for (let acc_id of accounts_ids) {
            ids_for_search.push(parseInt(acc_id.id))
        }
        const placeholders = ids_for_search.map(() => '?').join(',');
        let sql = `
        SELECT delta,sender,code FROM operations 
          WHERE (sender IN (${placeholders}) 
             OR receiver IN (${placeholders})) AND (time >= ? AND time <= ?)`
        let [rows] = await this.db.query<RowDataPacket[]>(sql, [...ids_for_search, ...ids_for_search, str_tmstmp, end_tmstmp])
        for (let row of rows) {
            if (ids_for_search.includes(row.sender)) {
                let key_to_write = TRANSACTION_CODES[parseInt(row.code)] as string;
                if (object_to_return[key_to_write] !== undefined
                    && object_to_return[key_to_write].sum != undefined
                    && object_to_return[key_to_write].transactions != undefined) {
                    object_to_return[key_to_write].sum += parseFloat(row.delta);
                    object_to_return[key_to_write].transactions += 1
                } else {
                    object_to_return[key_to_write] = {
                        "sum": parseFloat(row.delta),
                        "transactions": 1
                    }
                }
            } else {
                let key_to_write = TRANSACTION_CODES[0] as string;
                if (object_to_return[key_to_write] !== undefined
                    && object_to_return[key_to_write].sum != undefined
                    && object_to_return[key_to_write].transactions != undefined) {
                    object_to_return[key_to_write].sum += parseFloat(row.delta);
                    object_to_return[key_to_write].transactions += 1
                } else {
                    object_to_return[key_to_write] = {
                        "sum": parseFloat(row.delta),
                        "transactions": 1
                    }
                }
            }
        }
        return object_to_return;
    }
}

export default StatisticsDatabase;