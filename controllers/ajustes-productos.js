'use strict'
const validator = require('validator')
const mysqlConnection = require('../database/db.js');

const controller = {
    //--Registrar un nuevo ajuste--//
    save: (req, res) => {
		//-- Recoger los parámetros de la petición
		const params = req.body

		//-- Validar los datos 
		try{
            var validate_nombre = !validator.isEmpty(params.fcaj_fecha);                        
        }catch(err){
            return res.status(500).send({
				status: "Error",
				message: "Faltan parámetros, intente de nuevo!"
			}) 
        }
		if(validate_nombre){
			//-- Crear objeto de ajuste de inventario
            const {fcaj_fecha, fcaj_tipo, fcaj_justificacion, fcaj_cantidad, fcpr_id, fcal_id, fcus_id, fcaj_precioc, fcaj_preciov, fcaj_signo} = params;
            const query = `
                INSERT INTO fc_ajustes_inventario (fcaj_fecha, fcaj_tipo, fcaj_justificacion, fcaj_cantidad, fcaj_fecha_crea, fcaj_fecha_mod, fcpr_id, fcal_id, fcus_id) VALUES (?, ?, ?, ?, DATE_SUB(NOW(), INTERVAL 6 HOUR), DATE_SUB(NOW(), INTERVAL 6 HOUR), ?, ?, ?);
            `;
            const queryk = `
                INSERT INTO fc_kardex (fckx_tipo, fckx_signo, fckx_fecha, fckx_cantidad, fckx_precio_costo, fckx_precio_venta, fckx_id_trc, fckx_fecha_mod, fcpr_id, fcal_id, fcus_id) VALUES (?, ?, DATE_SUB(NOW(), INTERVAL 6 HOUR), ?, ?, ?, ?, DATE_SUB(NOW(), INTERVAL 6 HOUR), ?, ?, ?);
            `;
            mysqlConnection.query(query, [fcaj_fecha, fcaj_tipo, fcaj_justificacion, fcaj_cantidad, fcpr_id, fcal_id, fcus_id], (err, rows)=>{
                if(err){
                    return res.status(500).send({
                        status: "Error",
                        message: "Error al registrar ajuste de inventario!",
                        error: err
                    })  
                }
                let idaju = rows.insertId;

                //--Registrar Kardex
                mysqlConnection.query(queryk, ['Ajuste - '+fcaj_tipo, fcaj_signo, fcaj_cantidad, fcaj_precioc, fcaj_preciov, idaju, fcpr_id, fcal_id, fcus_id], (err, rowsk)=>{
                    if(err){
                        return res.status(500).send({
                            status: "Error",
                            message: "Error al registrar kardex de producto!",
                            error: err
                        })  
                    }
                    //** Calcular stock por producto y por almacén */
                    mysqlConnection.query("select fcal_id idalm, (SUM(IF(fckx_signo='+', fckx_cantidad, 0)) - SUM(IF(fckx_signo='-', fckx_cantidad, 0))) stock From fc_kardex Where fcpr_id="+fcpr_id+" And fckx_cantidad > 0 Group By fcal_id;", (err, rowstk)=>{
                        if(err){
                            return res.status(500).send({
                                status: "Error",
                                message: "Error al calcular stock por producto y almacén!",
                                error: err
                            })  
                        }
                        //--Recorrer totales por almacén--
                        rowstk.forEach((rowp) => {
                            // Actualizar stock por almacen y producto //
                            mysqlConnection.query("Update fc_det_prod_almacen Set fcpa_cantidad=?, fcpa_fecha_mod=DATE_SUB(NOW(), INTERVAL 6 HOUR) Where fcpr_id=? and fcal_id=?;", [rowp.stock, fcpr_id, rowp.idalm], (err, rowspa)=>{
                                if(err){
                                    return res.status(500).send({
                                        status: "Error",
                                        message: "Error al actualizar stock por producto y almacén!",
                                        error: err
                                    })  
                                }
                            });
                        });
                        return res.status(200).send({
                            status: "Success",
                            message: "Se registró el ajuste de inventario correctamente!",
                            ajuste: idaju
                        });
                    });
                });        
            });
		}else{
			return res.status(500).send({
				status: "Error",
				message: "Datos vacíos, intente de nuevo!"
			}) 
		}
	},
    //--Información de un ajuste específico--//
    show: (req, res) => { 
        let idaj = req.params.id;

		mysqlConnection.query("SELECT * FROM fc_ajustes_inventario Where fcaj_id="+idaj, (err, rows)=>{
            if(err){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar ajuste de inventario!"
                })  
            }
            return res.status(200).send({
                status: "Success",
                ajuste: rows
            });        
        })
    },
    //--Información de todos los ajustes registrados--//
    showg: (req, res) => {
        let idsuc = req.params.ids;
        let query=`SELECT ROW_NUMBER() OVER (ORDER BY coalesce(a.fcaj_id,0) desc) AS 'NO', a.fcaj_id, DATE_FORMAT(a.fcaj_fecha, '%d-%m-%Y') FECHA, a.fcaj_tipo TIPO, p.fcpr_codigo CODIGO, p.fcpr_nombre DESCRIPCION, a.fcaj_cantidad CANTIDAD, a.fcaj_justificacion JUSTIFICACION, n.fcal_nombre ALMACEN, 
        u.fcus_nombre USUARIO FROM fc_ajustes_inventario a inner join fc_productos p on a.fcpr_id=p.fcpr_id inner join fc_almacenes n on a.fcal_id=n.fcal_id inner join fc_usuarios u on u.fcus_id=a.fcus_id where n.fcsu_id=`+idsuc+` order by a.fcaj_id desc;`;
		
        mysqlConnection.query(query, (error, rows)=>{
            if(error){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar ajustes!"
                })  
            }
            return res.status(200).send({
                status: "Success",
                ajuste: rows
            });        
        })
    },
    //--Generar reporte de ajustes de inventario con parámetros--
    ajurep: (req, res) => {
        const params = req.body;
        let query = ``;

        //-- Crear objeto de venta
        const {fechai, fechaf, tipo, producto, fcpr_id, idsuc} = params;

        if(tipo == "All"){
            /** Cualquier tipo de ajuste */
            if(producto == "All"){
                /** Cualquier producto */
                query = `SELECT ROW_NUMBER() OVER (ORDER BY coalesce(a.fcaj_id,0) desc) AS 'NO', a.fcaj_id, DATE_FORMAT(a.fcaj_fecha, '%d-%m-%Y') FECHA, a.fcaj_tipo TIPO, p.fcpr_codigo CODIGO, p.fcpr_nombre DESCRIPCION, a.fcaj_cantidad CANTIDAD, a.fcaj_justificacion JUSTIFICACION, n.fcal_nombre ALMACEN, u.fcus_nombre USUARIO 
                FROM fc_ajustes_inventario a inner join fc_productos p on a.fcpr_id=p.fcpr_id inner join fc_almacenes n on a.fcal_id=n.fcal_id inner join fc_usuarios u on a.fcus_id=u.fcus_id where n.fcsu_id=`+idsuc+` and date(a.fcaj_fecha) between '`+fechai+`' and '`+fechaf+`' order by a.fcaj_id desc;`;
            } else{
                /** Producto específico */
                query = `SELECT ROW_NUMBER() OVER (ORDER BY coalesce(a.fcaj_id,0) desc) AS 'NO', a.fcaj_id, DATE_FORMAT(a.fcaj_fecha, '%d-%m-%Y') FECHA, a.fcaj_tipo TIPO, p.fcpr_codigo CODIGO, p.fcpr_nombre DESCRIPCION, a.fcaj_cantidad CANTIDAD, a.fcaj_justificacion JUSTIFICACION, n.fcal_nombre ALMACEN, u.fcus_nombre USUARIO 
                FROM fc_ajustes_inventario a inner join fc_productos p on a.fcpr_id=p.fcpr_id inner join fc_almacenes n on a.fcal_id=n.fcal_id inner join fc_usuarios u on a.fcus_id=u.fcus_id where n.fcsu_id=`+idsuc+` and a.fcpr_id=`+fcpr_id+` and date(a.fcaj_fecha) between '`+fechai+`' and '`+fechaf+`' order by a.fcaj_id desc;`;
            }  
        }else{
            /** Ajuste +/- */
            if(producto == "All"){
                /** Cualquier producto */
                query = `SELECT ROW_NUMBER() OVER (ORDER BY coalesce(a.fcaj_id,0) desc) AS 'NO', a.fcaj_id, DATE_FORMAT(a.fcaj_fecha, '%d-%m-%Y') FECHA, a.fcaj_tipo TIPO, p.fcpr_codigo CODIGO, p.fcpr_nombre DESCRIPCION, a.fcaj_cantidad CANTIDAD, a.fcaj_justificacion JUSTIFICACION, n.fcal_nombre ALMACEN, u.fcus_nombre USUARIO 
                FROM fc_ajustes_inventario a inner join fc_productos p on a.fcpr_id=p.fcpr_id inner join fc_almacenes n on a.fcal_id=n.fcal_id inner join fc_usuarios u on a.fcus_id=u.fcus_id where n.fcsu_id=`+idsuc+` and a.fcaj_tipo='`+tipo+`' and date(a.fcaj_fecha) between '`+fechai+`' and '`+fechaf+`' order by a.fcaj_id desc;`;
            } else{
                /** Producto específico */
                query = `SELECT ROW_NUMBER() OVER (ORDER BY coalesce(a.fcaj_id,0) desc) AS 'NO', a.fcaj_id, DATE_FORMAT(a.fcaj_fecha, '%d-%m-%Y') FECHA, a.fcaj_tipo TIPO, p.fcpr_codigo CODIGO, p.fcpr_nombre DESCRIPCION, a.fcaj_cantidad CANTIDAD, a.fcaj_justificacion JUSTIFICACION, n.fcal_nombre ALMACEN, u.fcus_nombre USUARIO 
                FROM fc_ajustes_inventario a inner join fc_productos p on a.fcpr_id=p.fcpr_id inner join fc_almacenes n on a.fcal_id=n.fcal_id inner join fc_usuarios u on a.fcus_id=u.fcus_id where n.fcsu_id=`+idsuc+` and a.fcaj_tipo='`+tipo+`' and a.fcpr_id=`+fcpr_id+` and date(a.fcaj_fecha) between '`+fechai+`' and '`+fechaf+`' order by a.fcaj_id desc;`;
            } 
        }
        mysqlConnection.query(query, (error, rows)=>{
            if(error){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar ajustes de productos con parámetros!"
                })  
            }
            if(rows.length > 0){
                return res.status(200).send({
                    status: "Success",
                    type: "Ok",
                    ajuste: rows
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