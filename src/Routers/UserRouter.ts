import express, {NextFunction, Request, Response} from "express";
import {JwtAuth} from "../middlewares/jwtMiddleware"
import connectToDatabase from "../db_connect";
import * as jwt from "jsonwebtoken";
import {RegisterChecker} from "../middlewares/registerMiddleware";
import UserDatabase from "../classes/UserDatabase";
import {AuthRequest} from "../classes/AuthRequest";
import {UserInterface} from "../interfaces/UserInterface";
import {sanitizeMiddleware} from "../middlewares/sanitizeMiddleware";
import Logger from "../classes/Logger";
import {loginLimiter} from "../middlewares/loginLimiter";
import moment from "moment";
import Redis from "ioredis";

const router = express.Router()
const logger = new Logger();
const redis = new Redis()

async function getDb(): Promise<UserDatabase> {
    const database = await connectToDatabase()
    return new UserDatabase(database);
}

async function tagLogin(user_id: number, ip: string, db: UserDatabase) {
    let res = await db.tagLogin(user_id, ip)
    if (!res) {
        let time = moment().unix();
        logger.errorLog(`Cannot tag login IP - ${ip} Time - ${time}`)
    }
}

router.get('/', JwtAuth, async (req: AuthRequest, res: Response) => {
    let db: UserDatabase = await getDb();
    let sql_res = await db.getBasicUserInfo(req.user)
    res.send(sql_res);
})
router.get('/profile', JwtAuth, async (req: AuthRequest, res: Response) => {
    let db: UserDatabase = await getDb();
    let data = await db.getExtendedUserInfo(req.user as UserInterface)
    res.send(data)
})
router.post("/login", loginLimiter, RegisterChecker, async (req: Request, res: Response) => {
    let db: UserDatabase = await getDb();
    const {sanitazed_username, sanitazed_password} = req.body;
    let data = await db.login(sanitazed_username, sanitazed_password)
    if (data != false) {
        data = data as UserInterface
        const user_obj = {id: data.id, username: data.username}
        const secret = process.env.JWT_SECRET;
        if (!secret) {
            return res.redirect(402, 'ERROR')
        }
        const token = jwt.sign(user_obj, secret, {expiresIn: '2m'})
        let refresh_token = jwt.sign(user_obj, secret, {expiresIn: '7d'})
        const cached_token = await redis.get(`user_${user_obj.id}_rfr_tkn`)
        if (cached_token) {
            refresh_token = cached_token;
        } else {
            await redis.set(`user_${user_obj.id}_rfr_tkn`, refresh_token, "EX", 60 * 1000 * 60 * 24 * 7)
        }
        res.cookie("__USER_TOKEN", token, {
            httpOnly: true,
            secure: true,
            sameSite: 'strict',
            maxAge: 60 * 1000 * 2
        })
        res.cookie("__REFRESH_TOKEN", refresh_token, {
            httpOnly: true,
            secure: true,
            sameSite: 'strict',
            maxAge: 60 * 1000 * 60 * 24 * 7
        })
        let forwarded_for = req.headers['x-forwarded-for'];
        let ip = '';
        if (forwarded_for != undefined) {
            let temp = forwarded_for.toString().split(',');
            if (temp[0] != undefined) {
                ip = temp[0].trim()
            } else {
                ip = ''
            }
        } else {
            ip = req.socket.remoteAddress || '';
        }
        await tagLogin(user_obj.id, ip, db);
        res.send(true)
    } else {
        res.send(false);
    }
})
router.get('/refresh', async (req: Request, res: Response) => {
    const refresh_token = req.cookies['__REFRESH_TOKEN'];
    if (!refresh_token) {
        res.redirect('/')
    }
    try {
        const secret = process.env.JWT_SECRET;
        if (!secret) {
            return res.redirect(402, 'ERROR')
        }
        const data = jwt.verify(refresh_token, secret) as { id: number, username: string };
        let user_obj = {
            id: data.id,
            username: data.username
        }
        const cached_token = await redis.get(`user_${user_obj.id}_rfr_tkn`)
        if (cached_token) {
            if (cached_token != refresh_token) {
                throw new Error();
            }
            const new_access_token = jwt.sign(user_obj, secret, {expiresIn: '2m'})
            res.cookie("__USER_TOKEN", new_access_token, {
                httpOnly: true,
                secure: true,
                sameSite: 'strict',
                maxAge: 60 * 1000 * 2
            })
            res.status(200).send(true)
        } else {
            throw new Error();
        }
    } catch (e) {
        res.clearCookie("__REFRESH_TOKEN")
        res.redirect('/');
    }
})
router.post('/edit', JwtAuth, sanitizeMiddleware({
    'name': 'string',
    'surname': 'string',
    'middle_name': 'string',
    'birth_date': 'string',
    'address': 'string',
    'rntrc': 'string',
}, false), async (req: AuthRequest, res: Response) => {
    let db: UserDatabase = await getDb();
    const {name, surname, middle_name, birth_date, address, rntrc} = req.body;
    const user = req.user as UserInterface;
    const data = await db.editUser(user.id, name, surname, middle_name, birth_date, address, rntrc)
    res.send(data)
})
router.post("/register", RegisterChecker, async (req: Request, res: Response) => {
    let db: UserDatabase = await getDb();
    const {sanitazed_username, sanitazed_password} = req.body;
    const user_created = await db.register(sanitazed_username, sanitazed_password);
    res.send(user_created)
})
router.post('/changePassword', JwtAuth, sanitizeMiddleware({"new_password": "string"}),
    async (req: AuthRequest, res: Response) => {
        let db: UserDatabase = await getDb();
        const {new_password} = req.body;
        if (new_password == null || new_password == '') {
            res.status(400).send({
                "message": "New password can`t be empty"
            })
        } else {
            let ip = '';
            let forwarded_for = req.headers['x-forwarded-for'];
            if (forwarded_for != undefined) {
                let temp = forwarded_for.toString().split(',');
                if (temp[0] != undefined) {
                    ip = temp[0].trim()
                } else {
                    ip = ''
                }
            } else {
                ip = req.socket.remoteAddress || '';
            }
            let result = await db.changePassword(req.user as UserInterface, new_password, ip)
            res.send(result)
        }
    })

export default router;