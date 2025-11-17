import {Response, NextFunction} from "express";
import {AuthRequest} from "../classes/AuthRequest";

export function sanitizeMiddleware(options: Record<string, string>, throw_error: Boolean = true) {
    return (req: AuthRequest, res: Response, next: NextFunction) => {
        if(req.body == undefined){
            return res.status(400).send({
                message: 'Missing attributes'
            });
        }
        const expected_keys = Object.keys(options);
        const received_keys = Object.keys(req.body)
        let difference = expected_keys.filter(x => !received_keys.includes(x));
        if (difference.length > 0) {
            return res.status(400).send({
                message: 'Missing attributes'
            });
        }
        for (const key in options) {
            let val_to_sanitaze = req.body[key];
            switch (options[key]) {
                case 'number':
                    val_to_sanitaze = parseInt(val_to_sanitaze);
                    if (isNaN(val_to_sanitaze) || typeof val_to_sanitaze != 'number') {
                        if (throw_error) {
                            return res.status(400).send({
                                message: 'Argument type mismatch'
                            });
                        }
                        val_to_sanitaze = null;
                    }
                    req.body[key] = val_to_sanitaze;
                    break;
                case 'float':
                    val_to_sanitaze = parseFloat(val_to_sanitaze);
                    if (isNaN(val_to_sanitaze) || typeof val_to_sanitaze != 'number') {
                        if (throw_error) {
                            return res.status(400).send({
                                message: 'Argument type mismatch'
                            });
                        }
                        val_to_sanitaze = null;
                    }
                    req.body[key] = val_to_sanitaze;
                    break;
                case 'string':
                    if (val_to_sanitaze == null) {
                        val_to_sanitaze = ''
                    }
                    val_to_sanitaze = val_to_sanitaze.toString()
                    val_to_sanitaze = val_to_sanitaze.trim();
                    if (typeof val_to_sanitaze != 'string') {
                        if (throw_error) {
                            return res.status(400).send({
                                message: 'Argument type mismatch'
                            });
                        }
                        val_to_sanitaze = null;
                    }
                    req.body[key] = val_to_sanitaze;
                    break;
                case 'bool':
                    if (typeof val_to_sanitaze != "boolean") {
                        if (throw_error) {
                            return res.status(400).send({
                                message: 'Argument type mismatch'
                            });
                        }
                        val_to_sanitaze = false;
                    }
                    req.body[key] = val_to_sanitaze;
                    break;
                default:
                    break;
            }
        }
        next();
    }
}