import {ResultSetHeader, RowDataPacket} from "mysql2/promise";
import bcrypt from 'bcrypt';
import Database from "./Database";
import {UserInterface} from "../interfaces/UserInterface";
import * as jwt from "jsonwebtoken"
import Redis from "ioredis";
import Logger from "./Logger";
import moment from "moment";

const logger = new Logger();
const redis = new Redis();

class UserDatabase extends Database {
    async getUsers(): Promise<RowDataPacket[]> {
        const [rows] = await this.db.query<RowDataPacket[]>("SELECT id, username FROM users");
        return rows;
    }

    async getBasicUserInfo(user: UserInterface | jwt.JwtPayload | undefined): Promise<RowDataPacket | boolean> {
        if (user == undefined || user.id == undefined) {
            return false;
        }
        const cachedData = await redis.get(`user_${user.id}_data`)
        if (cachedData) {
            const data = JSON.parse(cachedData);
            return {'id': data.id, 'username': data.username} as RowDataPacket;
        } else {
            const [rows] = await this.db.query<RowDataPacket[]>("SELECT id, username FROM users WHERE id = ? LIMIT 1", [user?.id]);
            if (rows.length > 0) {
                return rows[0] as RowDataPacket
            } else {
                return false;
            }
        }
    }

    async getExtendedUserInfo(user: UserInterface): Promise<RowDataPacket | boolean> {
        const cachedData = await redis.get(`user_${user.id}_data`)
        if (cachedData) {
            const data = JSON.parse(cachedData);
            return data as RowDataPacket;
        } else {
            const [rows] = await this.db.query<RowDataPacket[]>("SELECT id,username,name,surname,middle_name,birth_date,address,rntrc FROM users WHERE id = ? LIMIT 1", [user.id])
            if (rows.length > 0 && rows[0] != undefined) {
                await redis.set(`user_${user.id}_data`, JSON.stringify({
                    'id': rows[0].id,
                    'username': rows[0].username,
                    'name': rows[0].name,
                    'surname': rows[0].surname,
                    'middle_name': rows[0].middle_name,
                    'birth_date': rows[0].birth_date,
                    'address': rows[0].address,
                    'rntrc': rows[0].rntrc,
                    'verified': rows[0].verified
                }), 'EX', 900)
                return rows[0] as RowDataPacket
            } else {
                return false;
            }
        }
    }

    async register(username: string, password: string): Promise<boolean> {
        const hash = await bcrypt.hash(password, 12);
        try {
            const [result] = await this.db.query<ResultSetHeader>(
                "INSERT INTO users (username, password) VALUES (?, ?)",
                [username, hash]
            );
            return true;
        } catch (err) {
            return false;
        }
    }

    async editUser(user_id: number, name: string, surname: string, middle_name: string, birth_date: string, address: string, rntrc: string): Promise<boolean> {
        try {
            const [result] = await this.db.query("UPDATE users SET name = ?,surname = ?,middle_name = ?,birth_date = ?,address = ?, rntrc = ? WHERE id = ?", [name, surname, middle_name, birth_date, address, rntrc, user_id])
            return true;
        } catch (e) {
            return false;
        }
    }

    async login(username: string, password: string): Promise<Boolean | UserInterface> {
        const [rows] = await this.db.query<RowDataPacket[]>(
            "SELECT password,id,username,name,surname,middle_name,birth_date,address,rntrc,verified FROM users WHERE username = ?",
            [username]
        );

        if (rows.length === 0 || rows[0] == undefined) return false;

        const user = rows[0];
        const isUser = await bcrypt.compare(password, user.password);
        if (isUser) {
            await redis.set(`user_${user.id}_data`, JSON.stringify({
                'id': user.id,
                'username': user.username,
                'name': user.name,
                'surname': user.surname,
                'middle_name': user.middle_name,
                'birth_date': user.birth_date,
                'address': user.address,
                'rntrc': user.rntrc,
                'verified': user.verified
            }), 'EX', 900)
            return {id: user.id, username: user.username}
        } else {
            return false
        }
    }

    async tagLogin(user_id: number, ip: string): Promise<Boolean> {
        let [rows] = await this.db.query<ResultSetHeader>("INSERT INTO login_tracker (ip,user_id,time) VALUE(?,?,?)",
            [ip, user_id, moment().unix()])
        return rows.affectedRows == 1;
    }

    async changePassword(user: UserInterface, new_password: string, ip: string): Promise<boolean> {
        if (ip == '') {
            return false;
        }
        const new_pass_hashed = await bcrypt.hash(new_password, 12);
        let [oldest_login] = await this.db.query<RowDataPacket[]>("SELECT time FROM login_tracker" +
            " WHERE ip = ? ORDER BY id ASC LIMIT 1", ip)
        if (oldest_login[0] != undefined) {
            let first_time = oldest_login[0].time;
            let days_diff = moment().diff(moment.unix(first_time), 'days')
            if (days_diff >= 1) {
                logger.debugLog(`[PASSWORD CHANGED] - User ${user.id} changed password IP: ${ip}}
                 , TIME = ${moment().format("H:mm:ss DD.MM.YYYY")}`)
                let [resp] = await this.db.query<ResultSetHeader>("UPDATE users SET password = ?" +
                    " WHERE id = ?", [new_pass_hashed, user.id])
                return resp.affectedRows == 1;
            } else {
                logger.debugLog(`[PASSWORD ATTEMPT] - User ${user.id} attempt IP: ${ip}} ,
                 TIME = ${moment().format("H:mm:ss DD.MM.YYYY")}`)
                return false;
            }
        } else {
            return false;
        }
    }
}

export default UserDatabase;