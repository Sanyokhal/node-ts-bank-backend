import fs from 'node:fs';
import moment from "moment";

const log_path = 'logs'
const debug_log_path = 'debug_logs'

class Logger {
    errorLog(message: string) {
        if (!fs.existsSync(log_path)) {
            fs.mkdirSync(log_path)
        }
        let files = fs.readdirSync(log_path)
        let month = moment().format("MM_YYYY")
        if (!fs.existsSync(log_path + `/${month}`)) {
            fs.mkdirSync(log_path + `/${month}`)
        }
        let todays_date = moment().format("DD_MM_YYYY")
        let file__name = `${todays_date}.txt`
        let file__path = log_path + `/${month}/${file__name}`;
        if (!fs.existsSync(file__path)) {
            fs.writeFileSync(file__path, '', 'utf-8')
        }
        let current_time = moment().format("H:mm:ss");
        let new_message = `[${current_time}] -- Error -- ${message}\n`
        fs.appendFileSync(file__path, new_message, 'utf-8');
        return true;
    }

    debugLog(message: string) {
        if (!fs.existsSync(debug_log_path)) {
            fs.mkdirSync(debug_log_path)
        }
        let files = fs.readdirSync(debug_log_path)
        let month = moment().format("MM_YYYY")
        if (!fs.existsSync(debug_log_path + `/${month}`)) {
            fs.mkdirSync(debug_log_path + `/${month}`)
        }
        let todays_date = moment().format("DD_MM_YYYY")
        let file__name = `${todays_date}.txt`
        let file__path = debug_log_path + `/${month}/${file__name}`;
        if (!fs.existsSync(file__path)) {
            fs.writeFileSync(file__path, '', 'utf-8')
        }
        let current_time = moment().format("H:mm:ss");
        let new_message = `[${current_time}] -- DEBUG -- ${message}\n`
        fs.appendFileSync(file__path, new_message, 'utf-8');
        return true;
    }
}

export default Logger;