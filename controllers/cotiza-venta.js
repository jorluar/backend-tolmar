'use strict'
const mysqlConnection = require('../database/db.js');

const controller = {
    //--Registrar un nuevo venta--//
    save: (req, res) => {
		//-- Recoger los parámetros de la petición
		const params = req.body;
		const dataProducts = params.detCotiza;

        //-- Crear objeto de venta
        const {fccv_subtotal, fccv_isv, fccv_total, fccv_estado, fccv_descuento, fccl_id, fcus_id} = params;

        const query = `
            INSERT INTO fc_cotiza_ventas (fccv_fecha, fccv_subtotal, fccv_isv, fccv_total, fccv_estado, fccv_descuento, fccv_fecha_mod, fccl_id, fcus_id) VALUES (DATE_SUB(NOW(), INTERVAL 6 HOUR), ?, ?, ?, ?, ?, DATE_SUB(NOW(), INTERVAL 6 HOUR), ?, ?);
        `;
        mysqlConnection.query(query, [fccv_subtotal, fccv_isv, fccv_total, fccv_estado, fccv_descuento, fccl_id, fcus_id], (err, rows)=>{
            if(err){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al registrar cotización de venta!",
                    error: err
                });  
            }
            let insCzvta = rows.insertId;
                        
            //--Registrar detalle de productos--//
            dataProducts.forEach((detPro) => {
                mysqlConnection.query("INSERT INTO fc_det_cotiza_ventas (fcdcv_cantidad, fcdcv_precio, fcdcv_importe, fcdcv_fecha_mod, fcpr_id, fccv_id, fcal_id) VALUES (?, ?, ?, DATE_SUB(NOW(), INTERVAL 6 HOUR), ?, ?, ?);", [detPro.cantidad, detPro.precio, detPro.importe, detPro.id, insCzvta, detPro.idalm], (err, rowsd)=>{
                    if(err){
                        return res.status(500).send({
                            status: "Error",
                            message: "Error al registrar detalle de cotización de venta!",
                            error: err
                        }); 
                    }     
                });
            });

            return res.status(200).send({
                status: "Success",
                message: "Se registró la cotización de venta correctamente!",
                idctvta: insCzvta
            });  
        });
	},
    //--Actualización de una venta en específico--//
    update: (req, res) => {
		//--Recoger datos del venta
		const params = req.body;
        const dataProducts = params.detCotiza;

        //--Comprobar si venta existe en base de datos--//
        mysqlConnection.query("SELECT * FROM fc_cotiza_ventas WHERE fccv_id = "+params.fccv_id+";", (err, ctshop)=>{
            if(err){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al buscar venta específica!"
                });  
            }
            if (ctshop.length > 0) {
                //-- Si existe -- //
                //-- Crear objeto de venta
                const {fccv_subtotal, fccv_isv, fccv_total, fccl_id, fcus_id, fccv_id, fccv_estado, fccv_descuento, fccv_usr_autoriza} = params;
                const query = `
                    UPDATE fc_cotiza_ventas SET fccv_subtotal=?, fccv_isv=?, fccv_total=?, fccv_descuento=?, fccv_fecha_mod=DATE_SUB(NOW(), INTERVAL 6 HOUR), fccv_usuario_mod=?, fccl_id=?, fccv_usr_autoriza=?, fccv_estado=? WHERE fccv_id=?;
                `;
                //--Actualizar cotización de venta--//
                mysqlConnection.query(query, [fccv_subtotal, fccv_isv, fccv_total, fccv_descuento, fcus_id, fccl_id, fccv_usr_autoriza, fccv_estado, fccv_id], (err, rowsup)=>{
                    if(err){
                        return res.status(500).send({
                            status: "Error",
                            message: "Error al actualizar venta!",
                            error: err
                        })  
                    }
                    //--Eliminar detalle de cotización---
                    mysqlConnection.query("Delete From fc_det_cotiza_ventas Where fccv_id="+ fccv_id, (err, drows)=>{
                        if(err){
                            console.log('error al eliminar: ' + err)
                            return res.status(500).send({
                                status: "Error",
                                message: "Error al eliminar detalle de cotización de venta!",
                                error: err
                            })  
                        }
                        
                        //--Registrar detalle de productos--//
                        dataProducts.forEach((detPro) => {
                            mysqlConnection.query("INSERT INTO fc_det_cotiza_ventas (fcdcv_cantidad, fcdcv_precio, fcdcv_importe, fcdcv_fecha_mod, fcpr_id, fccv_id, fcal_id) VALUES (?, ?, ?, DATE_SUB(NOW(), INTERVAL 6 HOUR), ?, ?, ?);", [detPro.cantidad, detPro.precio, detPro.importe, detPro.id, fccv_id, detPro.idalm], (err, rowsd)=>{
                                if(err){
                                    return res.status(500).send({
                                        status: "Error",
                                        message: "Error al registrar detalle de cotización de venta!",
                                        error: err
                                    }); 
                                }     
                            });
                        });
                        return res.status(200).send({
                            status: "Success",
                            message: "Se actualizó la venta correctamente!"
                        }); 
                    });       
                }); 
            }else{
                return res.status(500).send({
                    status: "Empty",
                    message: "La venta "+params.fccv_id+" no está registrada!"
                });  
            }
        });
    },
    //--Cancelar una cotización de venta específica--//
    cancel: (req, res) => { 
        let idczcpra = req.params.id;
        let idusr = req.params.usr;

		mysqlConnection.query("Update fc_cotiza_ventas Set fccv_estado='Cancelada', fccv_fecha_mod=DATE_SUB(NOW(), INTERVAL 6 HOUR), fccv_usuario_mod="+idusr+" Where fccv_id="+idczcpra, (err, rows)=>{
            if(err){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al cancelar cotización de venta!"
                });  
            }
            return res.status(200).send({
                status: "Success"
            });   
        })
    },
    //--Registrar una cotización de venta específica--//
    registrar: (req, res) => { 
        let idczcpra = req.params.id;
        let idusr = req.params.usr;

		mysqlConnection.query("Update fc_cotiza_ventas Set fccv_estado='Registrada', fccv_fecha_mod=DATE_SUB(NOW(), INTERVAL 6 HOUR), fccv_usuario_mod="+idusr+" Where fccv_id="+idczcpra, (err, rows)=>{
            if(err){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al registrar cotización de venta!"
                });  
            }
            return res.status(200).send({
                status: "Success"
            });   
        })
    },
    //--Información de una cotización de venta específica--//
    show: (req, res) => { 
        let idczcpra = req.params.id;
        
		mysqlConnection.query("SELECT * FROM fc_cotiza_ventas p Inner Join fc_det_cotiza_ventas d On p.fccv_id=d.fccv_id Inner Join fc_usuarios u On p.fcus_id = u.fcus_id Where p.fccv_id="+idczcpra, (err, rows)=>{
            if(err){
                console.log('error show: ' + err)
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar cotización de venta!"
                })  
            }
            if(rows.length > 0){
                return res.status(200).send({
                    status: "Success",
                    ctvta: rows
                });  
            }else{
                return res.status(200).send({
                    status: "Empty"
                });  
            }     
        })
    },
    //--Información de las cotizaciones de venta de un usuario específico--//
    showus: (req, res) => { 
        let idusr = req.params.id;
        let mod = req.params.md, query='';

        if(mod == 'C'){
            //--Lista cotizaciones - modulo de cotizaciones
            query="SELECT v.*, concat('L. ', format(fccv_descuento,2)) vdscto, concat('L. ', format(fccv_subtotal,2)) vsub, concat('L. ', format(fccv_isv,2)) visv, concat('L. ', format(fccv_total,2)) vtot, c.fccl_nombre_completo cliente, u.fcus_nombre usuario, e.fcem_nombre_completo nempleado FROM fc_cotiza_ventas v Inner Join fc_clientes c On v.fccl_id=c.fccl_id Inner Join fc_usuarios u On v.fcus_id=u.fcus_id Inner Join fc_empleados e on u.fcem_id=e.fcem_id order by v.fccv_fecha desc limit 20000"; 
            /* por usuario, se deshabilita para que se muestren todas las cotizaciones a los usuarios de ventas.
            if(idusr > 0 ){
                query="SELECT v.*, concat('L. ', format(fccv_descuento,2)) vdscto, concat('L. ', format(fccv_subtotal,2)) vsub, concat('L. ', format(fccv_isv,2)) visv, concat('L. ', format(fccv_total,2)) vtot, c.fccl_nombre_completo cliente, v.fcus_id usuario, e.fcem_nombre_completo nempleado FROM fc_cotiza_ventas v Inner Join fc_clientes c On v.fccl_id=c.fccl_id Inner Join fc_usuarios u On v.fcus_id=u.fcus_id Inner Join fc_empleados e on u.fcem_id=e.fcem_id Where v.fcus_id="+idusr+" order by v.fccv_fecha desc limit 20000";
            }else{
                query="SELECT v.*, concat('L. ', format(fccv_descuento,2)) vdscto, concat('L. ', format(fccv_subtotal,2)) vsub, concat('L. ', format(fccv_isv,2)) visv, concat('L. ', format(fccv_total,2)) vtot, c.fccl_nombre_completo cliente, u.fcus_nombre usuario, e.fcem_nombre_completo nempleado FROM fc_cotiza_ventas v Inner Join fc_clientes c On v.fccl_id=c.fccl_id Inner Join fc_usuarios u On v.fcus_id=u.fcus_id Inner Join fc_empleados e on u.fcem_id=e.fcem_id order by v.fccv_fecha desc limit 20000"; 
            }*/
        }else{
            //--lista cotizaciones - modulo de factura de venta
            query="SELECT v.*, concat('L. ', format(fccv_descuento,2)) vdscto, concat('L. ', format(fccv_subtotal,2)) vsub, concat('L. ', format(fccv_isv,2)) visv, concat('L. ', format(fccv_total,2)) vtot, c.fccl_nombre_completo cliente, u.fcus_nombre usuario, e.fcem_nombre_completo nempleado FROM fc_cotiza_ventas v Inner Join fc_clientes c On v.fccl_id=c.fccl_id Inner Join fc_usuarios u On v.fcus_id=u.fcus_id Inner Join fc_empleados e on u.fcem_id=e.fcem_id Where v.fccv_estado='Registrada' order by v.fccv_fecha desc limit 20000"; 
             /* por usuario, se deshabilita para que se muestren todas las cotizaciones a los usuarios de ventas.
            if(idusr > 0 ){
                query="SELECT v.*, concat('L. ', format(fccv_descuento,2)) vdscto, concat('L. ', format(fccv_subtotal,2)) vsub, concat('L. ', format(fccv_isv,2)) visv, concat('L. ', format(fccv_total,2)) vtot, c.fccl_nombre_completo cliente, v.fcus_id usuario, e.fcem_nombre_completo nempleado FROM fc_cotiza_ventas v Inner Join fc_clientes c On v.fccl_id=c.fccl_id Inner Join fc_usuarios u On v.fcus_id=u.fcus_id Inner Join fc_empleados e on u.fcem_id=e.fcem_id Where v.fcus_id="+idusr+" and v.fccv_estado='Registrada' order by v.fccv_fecha desc limit 20000";
            }else{
                query="SELECT v.*, concat('L. ', format(fccv_descuento,2)) vdscto, concat('L. ', format(fccv_subtotal,2)) vsub, concat('L. ', format(fccv_isv,2)) visv, concat('L. ', format(fccv_total,2)) vtot, c.fccl_nombre_completo cliente, u.fcus_nombre usuario, e.fcem_nombre_completo nempleado FROM fc_cotiza_ventas v Inner Join fc_clientes c On v.fccl_id=c.fccl_id Inner Join fc_usuarios u On v.fcus_id=u.fcus_id Inner Join fc_empleados e on u.fcem_id=e.fcem_id Where v.fccv_estado='Registrada' order by v.fccv_fecha desc limit 20000"; 
            }*/
        }
        
		mysqlConnection.query(query, (err, rows)=>{
            if(err){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar cotizaciones de venta!"
                })  
            }
            if(rows.length > 0){
                return res.status(200).send({
                    status: "Success",
                    ctvta: rows
                });  
            }else{
                return res.status(200).send({
                    status: "Empty"
                });  
            }     
        })
    },
    //--Información del detalle de una cotización de venta específica--//
    showd: (req, res) => { 
        let idczcvta = req.params.id;
        
        let query=`
            SELECT d.fcpr_id id, p.fcpr_codigo codigo, p.fcpr_nombre nombre, d.fcdcv_precio precio, p.fcpr_precio_costo precioc, p.fcpr_precio_venta preciovta, d.fcdcv_cantidad cantidad, d.fcdcv_importe importe, 0 pcdescln, 0 vdescln, d.fcal_id idalm, a.fcal_nombre almacen, 
            (Select (select fcpa_cantidad from fc_det_prod_almacen where fcpa_estado='habilitado' and fcpr_id=d.fcpr_id and fcal_id=d.fcal_id)-(IFNULL(Sum(t.fcdv_cantidad),0)) stockp from fc_ventas v Inner Join fc_det_ventas t On v.fcvta_id = t.fcvta_id 
            Where v.fcvta_estado=1 And t.fcpr_id=d.fcpr_id And t.fcal_id=d.fcal_id) stockds, 'Si' entrega	FROM fc_det_cotiza_ventas d Inner Join fc_productos p On p.fcpr_id=d.fcpr_id Inner Join fc_almacenes a On a.fcal_id=d.fcal_id Where d.fccv_id=? Order by d.fcdcv_id
        `;
        
		mysqlConnection.query(query, [idczcvta], (err, rows)=>{
            if(err){
                //console.log('error showd: ' + err)
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar cotización de venta!"
                })  
            }
            if(rows.length > 0){
                return res.status(200).send({
                    status: "Success",
                    ctvta: rows
                });  
            }else{
                return res.status(200).send({
                    status: "Empty"
                });  
            }     
        })
    },
    //--Información de una cotizacion de venta por tipo--//
    showtp: (req, res) => { 
        let tipo = req.params.tp;
        
		mysqlConnection.query("SELECT * FROM fc_cotiza_ventas p INNER JOIN fc_usuarios u On p.fcus_id = u.fcus_id Where p.fccv_tipo="+tipo+" Order by p.fccv_fecha desc;", (err, rows)=>{
            if(err){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar venta!"
                })  
            }
            if(rows.length > 0){
                return res.status(200).send({
                    status: "Success",
                    ctvta: rows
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

		mysqlConnection.query("SELECT * FROM fc_cotiza_ventas Where fccv_fecha Between '"+fhi+"' And '"+fhf+"' ORDER BY fccv_fecha limit 20000;", (error, rows)=>{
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
                    ctvta: rows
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
		mysqlConnection.query("SELECT c.*, date_format(c.fccv_fecha, '%d/%m/%Y') cfecha, p.fccl_id id, p.fcpv_nombre proveedor FROM fc_cotiza_ventas c Inner Join fc_proveedores p On c.fccl_id=p.fccl_id ORDER BY c.fccv_fecha desc limit 20000;", (error, rows)=>{
            if(error){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar cotizaciones!"
                })  
            }
            if(rows.length > 0){
                return res.status(200).send({
                    status: "Success",
                    ctvta: rows
                });   
            }else{
                return res.status(200).send({
                    status: "Success"
                }); 
            }       
        });
    }
}

module.exports = controller;