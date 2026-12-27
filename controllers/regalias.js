'use strict'
const mysqlConnection = require('../database/db.js');

const controller = {
    //--Registrar una nueva regalía de productos--//
    save: (req, res) => {
		//-- Recoger los parámetros de la petición
        const params = req.body;
        const {fccl_id, fcus_id, puntosAcum, totpuntoscanje, totalrg} = params;
        const dataRegalia = params.detRegalia;
        let nwpuntos = puntosAcum - totpuntoscanje;
        
        const query = `
            INSERT INTO fc_regalias (fcrg_fecha, fcrg_fecha_mod, fcrg_usuario_mod, fcrg_total_puntos, fcrg_total_regalia, fccl_id, fcus_id) VALUES (DATE_SUB(NOW(), INTERVAL 6 HOUR), DATE_SUB(NOW(), INTERVAL 6 HOUR), ?, ?, ?, ?, ?);
        `;

        const queryd = `
            INSERT INTO fc_det_regalias (fcdrg_cantidad, fcdrg_precioc, fcdrg_preciov, fcdrg_puntos, fcdrg_importe, fcal_id, fcrg_id, fcprg_id, fcus_id, fcpr_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?);
        `;

        mysqlConnection.query(query, [fcus_id, totpuntoscanje, totalrg, fccl_id, fcus_id], (err, rows)=>{
            if(err){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al registrar regalía de productos!",
                    error: err
                })  
            }  
            let idrg = rows.insertId;
            
            dataRegalia.forEach((detReg) => {
                mysqlConnection.query(queryd, [detReg.cantidad, detReg.precioc, detReg.preciov, detReg.pcanje, detReg.importe, detReg.idalm, idrg, detReg.idprg, fcus_id, detReg.idpro], (errd, rowsd)=>{
                    if(errd){
                        return res.status(500).send({
                            status: "Error",
                            message: "Error al registrar detalle de regalía de productos!",
                            error: errd
                        })  
                    }   
                });
            });
            return res.status(200).send({
                status: "Success",
                message: "Se registró la regalía de productos correctamente!",
                nwpuntos: nwpuntos
            });
        });       
	},
    /** Actualizar puntos acumulados del cliente */
    updatecl: (req, res) => {
        //-- Recoger los parámetros de la petición
        const params = req.body

        //-- Crear objeto de regalía de productos
        const {tpuntos, fccl_id} = params;

        mysqlConnection.query("Update fc_clientes Set fccl_puntos=? Where fccl_id=?;", [tpuntos, fccl_id], (err, rows)=>{
            if(err){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al actualizar puntos acumulados de cliente!",
                    error: err
                }); 
            }  
            return res.status(200).send({
                status: "Success",
                message: "Se actualizaron los puntos acumulados del cliente correctamente!"
            });
        }); 
    },
    //--Registrar un nuevo producto para regalía--//
    savep: (req, res) => {
        //-- Recoger los parámetros de la petición
        const params = req.body

        //-- Crear objeto de regalía de productos
        const {fcprg_valor_puntos, fcprg_estado, fcpr_id, fcus_id} = params;
        const query = `
            INSERT INTO fc_productos_regalia (fcprg_valor_puntos, fcprg_estado, fcprg_fecha_crea, fcprg_fecha_mod, fcprg_usuario_mod, fcpr_id, fcus_id) VALUES (?, ?, DATE_SUB(NOW(), INTERVAL 6 HOUR), DATE_SUB(NOW(), INTERVAL 6 HOUR), ?, ?, ?);
        `;
        mysqlConnection.query(query, [fcprg_valor_puntos, fcprg_estado, fcus_id, fcpr_id, fcus_id], (err, rows)=>{
            if(err){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al registrar productos para regalía!",
                    error: err
                })  
            }
            return res.status(200).send({
                status: "Success",
                message: "Se registró el producto para regalía correctamente!"
            });        
        });
    },
    //--Actualización de una regalía de productos específica--//
    update: (req, res) => {
		//--Recoger datos dla regalía de productos
		const params = req.body;
        //--Comprobar si nuevo regalía de productos existe en base de datos--//
        mysqlConnection.query("SELECT * FROM fc_regalias WHERE fcrg_id = "+params.fcrg_id+";", (err, rowrg)=>{
            if(err){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al buscar regalía de productos específica!"
                })  
            }
            if (rowrg.length > 0) {
                const {fcrg_id} = params;
                //-- Si existe, se eliminan los registros relacionados --//
                mysqlConnection.query("Delete From fc_regalias Where fcrg_id=", [fcrg_id], (err, rowsd)=>{
                    if(err){
                        return res.status(500).send({
                            status: "Error",
                            message: "Error al eliminar regalías de productos!",
                            error: err
                        })  
                    }
                    const query = `
                        INSERT INTO fc_regalias (fcrg_fecha, fcrg_cantidad, fcrg_fecha_mod, fcrg_usuario_mod, fcprg_id, fcus_id) VALUES (DATE_SUB(NOW(), INTERVAL 6 HOUR), ?, DATE_SUB(NOW(), INTERVAL 6 HOUR), ?, ?, ?);
                    `;
                    dataRegalia.forEach((detReg) => {
                        mysqlConnection.query(query, [detReg.fcrg_cantidad, detReg.fcus_id, detReg.fcprg_id, detReg.fcus_id], (err, rows)=>{
                            if(err){
                                return res.status(500).send({
                                    status: "Error",
                                    message: "Error al registrar regalía de productos!",
                                    error: err
                                })  
                            }        
                        });
                    });
                    return res.status(200).send({
                        status: "Success",
                        message: "Se registró la regalía de productos correctamente!"
                    });
                }); 
            }else{
                return res.status(500).send({
                    status: "Empty",
                    message: "La regalía de productos "+params.fcrg_id+" no está registrado!"
                });  
            }
        });
    },
    //--Actualización de información para un producto agregado para regalía--//
    updatep: (req, res) => {
		//--Recoger datos del compra
		const params = req.body;

        //--Comprobar si producto en regalía existe en base de datos--//
        mysqlConnection.query("SELECT * FROM fc_productos_regalia WHERE fcprg_id = "+params.fcprg_id+";", (err, rowprg)=>{
            if(err){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al buscar producto en regalía!"
                });  
            }
            if (rowprg.length > 0) {
                //-- Si existe -- //
                const {fcprg_valor_puntos, fcprg_estado, fcpr_id, fcus_id, fcprg_id} = params;
                const query = `
                    UPDATE fc_productos_regalia SET fcprg_valor_puntos=?, fcprg_estado=?, fcprg_fecha_mod=DATE_SUB(NOW(), INTERVAL 6 HOUR), fcpr_id=?, fcprg_usuario_mod=? WHERE fcprg_id=?;
                `;
                //--Actualizar información del compra--//
                mysqlConnection.query(query, [fcprg_valor_puntos, fcprg_estado, fcpr_id, fcus_id, fcprg_id], (err, rowsup)=>{
                    if(err){
                        return res.status(500).send({
                            status: "Error",
                            message: "Error al actualizar producto en regalía!",
                            error: err
                        })  
                    }
                    return res.status(200).send({
                        status: "Success",
                        message: "Se actualizó la información del producto en regalía correctamente!"
                    });     
                }); 
            }else{
                return res.status(500).send({
                    status: "Empty",
                    message: "El producto en regalia "+params.fcprg_id+" no está registrado!"
                });  
            }
        });
    },
    //--Información de una regalía de productos específica--//
    show: (req, res) => { 
        let idrg = req.params.id;

		mysqlConnection.query("SELECT * FROM fc_regalias Where fcrg_id="+idrg, (err, rows)=>{
            if(err){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar regalía de productos!"
                })  
            }
            return res.status(200).send({
                status: "Success",
                regalia: rows
            });        
        })
    },
    //*--Información de todas las regalias registradas--//
    showg: (req, res) => {
		mysqlConnection.query("SELECT r.fcrg_id ID, DATE_FORMAT(r.fcrg_fecha,'%d/%m/%Y') FECHA, c.fccl_nombre_completo CLIENTE, r.fcrg_total_puntos PUNTOS_CANJEADOS, CONCAT('L. ', format(r.fcrg_total_regalia,2)) TOTAL_REGALIA, u.fcus_nombre USUARIO FROM fc_regalias r Inner Join fc_clientes c On r.fccl_id=c.fccl_id Inner Join fc_usuarios u On r.fcus_id=u.fcus_id Order BY r.fcrg_fecha desc limit 20000;", (error, rows)=>{
            if(error){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar regalía de productos!"
                })  
            }
            if(rows.length > 0){
                return res.status(200).send({
                    status: "Success",
                    type: "Ok",
                    regalia: rows
                });
            }else{
                return res.status(200).send({
                    status: "Success",
                    type: "Empty"
                });
            }        
        })
    },
    //*--Información de todos los productos en regalia registrados--//
    showgp: (req, res) => {
		mysqlConnection.query("SELECT p.fcprg_id NO, p.fcpr_id ID, u.fcpr_codigo CODIGO, u.fcpr_nombre NOMBRE, p.fcprg_valor_puntos NUM_PUNTOS, p.fcprg_estado ESTADO_REGALIA FROM fc_productos_regalia p Inner Join fc_productos u On p.fcpr_id=u.fcpr_id Order BY u.fcpr_nombre;", (error, rows)=>{
            if(error){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar productos en regalía!"
                })  
            }
            return res.status(200).send({
                status: "Success",
                regalia: rows
            });        
        })
    },
    //--Información de productos en regalía para select--//
    showsl: (req, res) => {
        let idsuc = req.params.ids;
        let query="";

        if(idsuc == 1){
            //--Sucursal principal
            query = "SELECT p.fcpr_id id, p.fcprg_id idpr, u.fcpr_codigo codigo, u.fcpr_nombre nombre, u.fcpr_precio_costo precioc, u.fcpr_precio_venta preciov, u.fcpr_stock stock, p.fcprg_valor_puntos valpuntos FROM fc_productos_regalia p Inner Join fc_productos u On p.fcpr_id=u.fcpr_id Where p.fcprg_estado='Habilitado' and u.fcpr_stock > 0 ORDER BY u.fcpr_nombre;";
        }else{
            query = "SELECT p.fcpr_id id, p.fcprg_id idpr, u.fcpr_codigo codigo, u.fcpr_nombre nombre, u.fcpr_precio_costo precioc, u.fcpr_precio_venta preciov, u.fcpr_stock stock, p.fcprg_valor_puntos valpuntos FROM fc_productos_regalia p Inner Join fc_productos u On p.fcpr_id=u.fcpr_id Where p.fcprg_estado='Habilitado' and u.fcpr_stock2 > 0 ORDER BY u.fcpr_nombre;";
        }
		mysqlConnection.query(query, (error, rows)=>{
            if(error){
                //console.log(error)
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar regalía de productos!"
                })  
            }
            return res.status(200).send({
                status: "Success",
                product: rows
            });        
        })
    },
    //*--Información detallada de una regalía específica--//
    showd: (req, res) => {
        let idrg = req.params.id;

		mysqlConnection.query("SELECT r.fcrg_id ID, DATE_FORMAT(r.fcrg_fecha,'%d/%m/%Y') FECHA, u.fcpr_codigo CODIGO, u.fcpr_nombre PRODUCTO, d.fcdrg_cantidad CANT_REGALIA, d.fcdrg_puntos VALOR_PUNTOS, concat('L. ', d.fcdrg_importe) VALOR_REGALIA, c.fccl_nombre_completo CLIENTE, e.fcal_nombre ALMACEN FROM fc_regalias r Inner Join fc_det_regalias d On r.fcrg_id=d.fcrg_id Inner Join fc_productos_regalia p On d.fcprg_id=p.fcprg_id Inner Join fc_productos u On p.fcpr_id=u.fcpr_id Inner Join fc_clientes c On r.fccl_id=c.fccl_id Inner Join fc_almacenes e On e.fcal_id=d.fcal_id Where r.fcrg_id = "+idrg+" Order BY u.fcpr_nombre;", (error, rows)=>{
            if(error){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar detalle de regalía de productos!"
                })  
            }
            if(rows.length > 0){
                return res.status(200).send({
                    status: "Success",
                    type: "Ok",
                    regalia: rows
                });
            }else{
                return res.status(200).send({
                    status: "Success",
                    type: "Empty"
                });
            }        
        })
    }
}

module.exports = controller;