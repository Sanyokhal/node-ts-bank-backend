import mysql, {Connection} from "mysql2/promise";
import dotenv from "dotenv";
dotenv.config()
const host = process.env.DB_HOST!;
const user = process.env.DB_USER!;
const password = process.env.DB_PASS!;
const port = Number(process.env.DB_PORT!);
const databaseName = process.env.DB_SCHEMA!;


async function connectToDatabase(): Promise<Connection> {
    return await mysql.createConnection({
        host,
        user,
        password,
        port,
        database: databaseName
    });
}

export default connectToDatabase;