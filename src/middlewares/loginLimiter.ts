import {Response, NextFunction} from "express";
import {AuthRequest} from "../classes/AuthRequest";
import Redis from 'ioredis';

const redis = new Redis()

export function loginLimiter(req: AuthRequest, res: Response, next: NextFunction) {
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
    redis.get(`${ip}`, (err, result) => {
        if (result == null) {
            redis.set(`${ip}`, 1, 'EX', 3600, (err, result) => {
                    next();
                }
            )
        } else {
            if (parseInt(result) > 10) {
                return res.status(400).send({message: 'Login rate limit exceeded'})
            }
            redis.set(`${ip}`, parseInt(result) + 1, 'EX', 3600, (err, result) => {
                next();
            })
        }
    })
}