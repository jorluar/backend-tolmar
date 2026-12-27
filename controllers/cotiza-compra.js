'use strict'
const mysqlConnection = require('../database/db.js');

const controller = {
    //--Registrar un nuevo compra--//
    save: (req, res) => {
		//-- Recoger los parámetros de la petición
		const params = req.body;
		const dataProducts = params.detCotiza;

        //-- Crear objeto de compra
        const {fccc_subtotal, fccc_isv, fccc_total, fcpv_id, fcus_id} = params;

        const query = `
            INSERT INTO fc_cotiza_compras (fccc_fecha, fccc_subtotal, fccc_isv, fccc_total, fccc_estado, fccc_fecha_mod, fcpv_id, fcus_id) VALUES (DATE_SUB(NOW(), INTERVAL 6 HOUR), ?, ?, ?, 'Registrada', DATE_SUB(NOW(), INTERVAL 6 HOUR), ?, ?);
        `;
        mysqlConnection.query(query, [fccc_subtotal, fccc_isv, fccc_total, fcpv_id, fcus_id], (err, rows)=>{
            if(err){
                //console.log('err: ' + err)
                return res.status(500).send({
                    status: "Error",
                    message: "Error al registrar cotización de compra!",
                    error: err
                });  
            }
            let insCzcpra = rows.insertId;
                        
            //--Registrar detalle de productos--//
            dataProducts.forEach((detPro) => {
                mysqlConnection.query("INSERT INTO fc_det_cotiza_compras (fcdcc_cantidad, fcdcc_precio, fcdcc_importe, fcdcc_isv, fcdcc_fecha_mod, fcpr_id, fccc_id) VALUES (?, ?, ?, ?, DATE_SUB(NOW(), INTERVAL 6 HOUR), ?, ?);", [detPro.cantidad, detPro.precio, detPro.importe, detPro.visv, detPro.id, insCzcpra], (err, rowsd)=>{
                    if(err){
                        //console.log('err det: ' + err)
                        return res.status(500).send({
                            status: "Error",
                            message: "Error al registrar detalle de cotización de compra!",
                            error: err
                        }); 
                    }     
                });
            });
            return res.status(200).send({
                status: "Success",
                message: "Se registró la cotización de compra correctamente!"
            });  
        });
	},
    //--Actualización de una compra en específico--//
    update: (req, res) => {
		//--Recoger datos del compra
		const params = req.body;
        const dataProducts = params.detCotiza;

        //--Comprobar si compra existe en base de datos--//
        mysqlConnection.query("SELECT * FROM fc_cotiza_compras WHERE fccc_id = "+params.fccc_id+";", (err, ctshop)=>{
            if(err){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al buscar compra específica!"
                });  
            }
            if (ctshop.length > 0) {
                //-- Si existe -- //
                //-- Crear objeto de compra
                const {fccc_subtotal, fccc_isv, fccc_total, fcpv_id, fcus_id, fccc_id} = params;
                const query = `
                    UPDATE fc_cotiza_compras SET fccc_subtotal=?, fccc_isv=?, fccc_total=?, fccc_fecha_mod=DATE_SUB(NOW(), INTERVAL 6 HOUR), fccc_usuario_mod=?, fcpv_id=? WHERE fccc_id=?;
                `;
                //--Actualizar información del compra--//
                mysqlConnection.query(query, [fccc_subtotal, fccc_isv, fccc_total, fcus_id, fcpv_id, fccc_id], (err, rowsup)=>{
                    if(err){
                        return res.status(500).send({
                            status: "Error",
                            message: "Error al actualizar compra!",
                            error: err
                        })  
                    }
                    //--Eliminar detalle de cotización---
                    mysqlConnection.query("Delete From fc_det_cotiza_compras Where fccc_id="+ fccc_id, (err, drows)=>{
                        if(err){
                            return res.status(500).send({
                                status: "Error",
                                message: "Error al eliminar detalle de cotización de compra!",
                                error: err
                            })  
                        }
                        //--Registrar detalle de productos--//
                        dataProducts.forEach((detPro) => {
                            mysqlConnection.query("INSERT INTO fc_det_cotiza_compras (fcdcc_cantidad, fcdcc_precio, fcdcc_importe, fcdcc_isv, fcdcc_fecha_mod, fcpr_id, fccc_id) VALUES (?, ?, ?, ?, DATE_SUB(NOW(), INTERVAL 6 HOUR), ?, ?);", [detPro.cantidad, detPro.precio, detPro.importe, detPro.visv, detPro.id, fccc_id], (err, rowsd)=>{
                                if(err){
                                    return res.status(500).send({
                                        status: "Error",
                                        message: "Error al registrar detalle de cotización de compra!",
                                        error: err
                                    }); 
                                }     
                            });
                        });
                        return res.status(200).send({
                            status: "Success",
                            message: "Se actualizó la compra correctamente!"
                        }); 
                    });       
                }); 
            }else{
                return res.status(500).send({
                    status: "Empty",
                    message: "La compra "+params.fccc_id+" no está registrada!"
                });  
            }
        }); 
    },
    //--Información de una cotización de compra específica--//
    show: (req, res) => { 
        let idczcpra = req.params.id;
        
		mysqlConnection.query("SELECT * FROM fc_cotiza_compras p Inner Join fc_det_cotiza_compras d On p.fccc_id=d.fccc_id Inner Join fc_usuarios u On p.fcus_id = u.fcus_id Where p.fccc_id="+idczcpra, (err, rows)=>{
            if(err){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar cotización de compra!"
                })  
            }
            if(rows.length > 0){
                return res.status(200).send({
                    status: "Success",
                    ctcpra: rows
                });  
            }else{
                return res.status(200).send({
                    status: "Empty"
                });  
            }     
        })
    },
     //--Información del detalle de una cotización de compra específica--//
     showd: (req, res) => { 
        let idczcpra = req.params.id;
        let modcz = req.params.md;
        let idsuc = req.params.ids;
        let query="";

        if(modcz == 'C'){
            query="SELECT 0 rebaja, d.fcpr_id id, p.fcpr_codigo codigo, p.fcpr_nombre nombre, d.fcdcc_precio precio, d.fcdcc_cantidad cantidad, d.fcdcc_importe importe, p.fcpr_precio_venta preciov, (Select al.fcal_id From fc_almacenes al Inner Join fc_det_prod_almacen dp On al.fcal_id=dp.fcal_id Where dp.fcpa_almacen_principal='Si' and dp.fcpa_estado='Habilitado' and dp.fcpr_id=p.fcpr_id and al.fcsu_id="+idsuc+" limit 1) idalm, (Select al.fcal_nombre From fc_almacenes al Inner Join fc_det_prod_almacen dp On al.fcal_id=dp.fcal_id Where dp.fcpa_almacen_principal='Si' and dp.fcpa_estado='Habilitado' and dp.fcpr_id=p.fcpr_id and al.fcsu_id="+idsuc+" limit 1) almacen, p.fcpr_margen margen, p.fcpr_isv visv, p.fcpr_isv pisv, case when d.fcdcc_isv='si' then 'ISV' else 'Exento' end isv, d.fccc_id FROM fc_det_cotiza_compras d Inner Join fc_productos p On p.fcpr_id=d.fcpr_id Where d.fccc_id="+idczcpra+" Order by d.fcdcc_id;";
        }else{
            query="SELECT 0 rebaja, d.fcpr_id id, p.fcpr_codigo codigo, p.fcpr_nombre nombre, d.fcdcc_precio, case when d.fcdcc_precio = 0 then p.fcpr_precio_costo else d.fcdcc_precio end precio, d.fcdcc_cantidad cantidad, d.fcdcc_importe, case when d.fcdcc_importe=0 then ((case when d.fcdcc_precio = 0 then p.fcpr_precio_costo else d.fcdcc_precio end) * d.fcdcc_cantidad) else d.fcdcc_importe end importe, p.fcpr_precio_venta preciov, (Select al.fcal_id From fc_almacenes al Inner Join fc_det_prod_almacen dp On al.fcal_id=dp.fcal_id Where dp.fcpa_almacen_principal='Si' and dp.fcpa_estado='Habilitado' and dp.fcpr_id=p.fcpr_id and al.fcsu_id="+idsuc+" limit 1) idalm, (Select al.fcal_nombre From fc_almacenes al Inner Join fc_det_prod_almacen dp On al.fcal_id=dp.fcal_id Where dp.fcpa_almacen_principal='Si' and dp.fcpa_estado='Habilitado' and dp.fcpr_id=p.fcpr_id and al.fcsu_id="+idsuc+" limit 1) almacen, d.fccc_id fccc_id, p.fcpr_margen margen, d.fcdcc_isv pisv, case when d.fcdcc_isv='si' then 'ISV' else 'Exento' end isv, c.fccc_subtotal vsub, c.fccc_isv visv, c.fccc_total vtot FROM fc_cotiza_compras c Inner Join fc_det_cotiza_compras d On c.fccc_id=d.fccc_id Inner Join fc_productos p On p.fcpr_id=d.fcpr_id Where c.fccc_id="+idczcpra+" Order by d.fcdcc_id;"
        }
        
		mysqlConnection.query(query, (err, rows)=>{
            if(err){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar cotización de compra!"
                })  
            }
            if(rows.length > 0){
                return res.status(200).send({
                    status: "Success",
                    ctcpra: rows
                });  
            }else{
                return res.status(200).send({
                    status: "Empty"
                });  
            }     
        })
    },
    //--Información de una compra por tipo--//
    showtp: (req, res) => { 
        let tipo = req.params.tp;
        
		mysqlConnection.query("SELECT * FROM fc_cotiza_compras p INNER JOIN fc_usuarios u On p.fcus_id = u.fcus_id Where p.fccc_tipo="+tipo+" Order by p.fccc_fecha desc;", (err, rows)=>{
            if(err){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar compra!"
                })  
            }
            if(rows.length > 0){
                return res.status(200).send({
                    status: "Success",
                    ctcpra: rows
                });  
            }else{
                return res.status(200).send({
                    status: "Empty"
                });  
            }     
        })
    },
    //--Información de todas las cotizaciones por rango de fecha--//
    showfh: (req, res) => {
        let fhi = req.params.fi;
        let fhf = req.params.ff;

		mysqlConnection.query("SELECT * FROM fc_cotiza_compras Where fccc_fecha Between '"+fhi+"' And '"+fhf+"' ORDER BY fccc_fecha limit 20000;", (error, rows)=>{
            if(error){
                console.log(error)
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar cotizaciones!"
                })  
            }
            if(rows.length > 0){
                return res.status(200).send({
                    status: "Success",
                    ctcpra: rows
                });   
            }else{
                return res.status(200).send({
                    status: "Success"
                }); 
            }     
        });
    },
    //--Información de todas las cotizaciones registradas--//
    showg: (req, res) => {
        let idsuc = req.params.ids;
		mysqlConnection.query("SELECT c.*, date_format(c.fccc_fecha, '%d/%m/%Y') cfecha, p.fcpv_id id, p.fcpv_nombre proveedor, concat('L. ', format(c.fccc_subtotal,2)) csub, concat('L. ', format(c.fccc_isv,2)) cisv, concat('L. ', format(c.fccc_total,2)) ctot FROM fc_cotiza_compras c Inner Join fc_proveedores p On c.fcpv_id=p.fcpv_id Inner Join fc_usuarios u On c.fcus_id=u.fcus_id Where fccc_estado='Registrada' and u.fcsu_id="+idsuc+" ORDER BY c.fccc_fecha desc limit 20000;", (error, rows)=>{
            if(error){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar cotizaciones!"
                })  
            }
            if(rows.length > 0){
                return res.status(200).send({
                    status: "Success",
                    type: "Ok",
                    ctcpra: rows
                });   
            }else{
                return res.status(200).send({
                    status: "Success",
                    type: "Empty"
                }); 
            }       
        });
    }
}

module.exports = controller;